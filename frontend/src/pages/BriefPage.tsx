import { useEffect, useState, useRef } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import type { BriefResponse, Requirement, BriefVersion, RefinementResponse, ClientResponseAnalysis } from "../types/brief";
import { getBrief, updateBrief, listVersions, getVersion, restoreVersion, ApiError, API_BASE, refineBrief, analyzeClientResponse, setApproval, createShareLink, authHeaders } from "../lib/api";
import { Badge } from "../components/ui/badge";
import { SourceViewer } from "../components/SourceViewer";

const variantStyles: Record<string, string> = {
  confirmed: "border-[#7A8B6F]/40 bg-[#E6EBE3]/60",
  unclear: "border-[#B8A88A]/40 bg-[#F5F0E6]/60",
  missing: "border-[#A2544A]/40 bg-[#F5E6E6]/60",
};

const variantLabels: Record<string, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      resolve();
    } catch (e) {
      reject(e);
    } finally {
      document.body.removeChild(ta);
    }
  });
}

function loadChecklist(key: string): Set<number> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0));
  } catch {
    return new Set();
  }
}

function saveChecklist(key: string, completed: Set<number>) {
  try {
    localStorage.setItem(key, JSON.stringify([...completed]));
  } catch {
    // ignore storage errors
  }
}

function RequirementCard({ item, variant, onHighlight, onApprove }: {
  item: Requirement;
  variant: "confirmed" | "unclear" | "missing";
  onHighlight: (start: number, end: number) => void;
  onApprove?: (id: string, status: "pending" | "approved" | "rejected") => void;
}) {
  const approval = item.approval || "pending";
  return (
    <li className={`rounded-md p-4 border ${variantStyles[variant]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-[#1C1C1C]">{item.statement}</p>
        <div className="flex items-center gap-2">
          <Badge variant={variant}>{variantLabels[variant]}</Badge>
          {onApprove && (
            <div className="flex gap-1 no-print">
              <button
                onClick={() => onApprove(item.id, "approved")}
                className={`rounded px-1.5 py-0.5 text-xs ${approval === "approved" ? "bg-[#7A8B6F] text-white" : "border border-[#E3DFD6] text-[#6B665C] hover:border-[#7A8B6F]"}`}
                aria-label={`Approve ${item.statement}`}
              >
                ✓
              </button>
              <button
                onClick={() => onApprove(item.id, "rejected")}
                className={`rounded px-1.5 py-0.5 text-xs ${approval === "rejected" ? "bg-[#A2544A] text-white" : "border border-[#E3DFD6] text-[#6B665C] hover:border-[#A2544A]"}`}
                aria-label={`Reject ${item.statement}`}
              >
                ×
              </button>
            </div>
          )}
        </div>
      </div>
      {item.evidence?.length ? (
        <ul className="mt-2 space-y-1">
          {item.evidence.map((e, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onHighlight(e.start, e.end)}
                className="text-sm italic text-[#6B665C] hover:text-[#1C1C1C] underline decoration-dotted focus:outline-none focus:ring-2 focus:ring-[#7A8B6F] rounded px-0.5 text-left min-h-[24px]"
                aria-label={`Highlight source evidence: ${e.quote}`}
              >
                “{e.quote}”
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function BriefPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation() as { state?: { brief?: BriefResponse; raw?: string } };
  const [brief, setBrief] = useState<BriefResponse | null>(location.state?.brief ?? null);
  const [raw, setRaw] = useState(location.state?.raw ?? "");
  const [loading, setLoading] = useState(!brief);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<{ start: number; end: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBrief, setEditBrief] = useState<BriefResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [versions, setVersions] = useState<BriefVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const [viewingVersion, setViewingVersion] = useState<number | null>(null);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [refining, setRefining] = useState(false);
  const [refinementClientResponse, setRefinementClientResponse] = useState("");
  const [refinementAnswers, setRefinementAnswers] = useState<Record<string, string>>({});
  const [refiningLoading, setRefiningLoading] = useState(false);
  const [refinementError, setRefinementError] = useState<string | null>(null);
  const [clientAnalysis, setClientAnalysis] = useState<ClientResponseAnalysis | null>(null);
  const [changeDiff, setChangeDiff] = useState<RefinementResponse["diff"] | null>(null);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [copyError, setCopyError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [refinementSections, setRefinementSections] = useState<string[]>(["requirements", "questions", "deliverables", "risks"]);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (brief) {
      setCompleted(loadChecklist(`briefready-checklist-${hashString(brief.raw_request || raw)}`));
      return;
    }
    if (!id) {
      setError("No brief ID provided.");
      setLoading(false);
      return;
    }
    setLoading(true);
    getBrief(id)
      .then((data) => {
        setBrief(data);
        setRaw(data.raw_request);
        setCompleted(loadChecklist(`briefready-checklist-${hashString(data.raw_request)}`));
      })
      .catch((e) => {
        if (e instanceof ApiError) {
          setError(e.status === 404 ? "Brief not found." : e.message);
        } else {
          setError("Failed to load brief.");
        }
      })
      .finally(() => setLoading(false));
  }, [id, brief, raw]);

  useEffect(() => {
    if (!loading && brief && mainRef.current) {
      mainRef.current.focus();
    }
  }, [loading, brief]);

  const copyBrief = async () => {
    if (!brief) return;
    setCopyError(null);
    const text = [
      brief.project_title,
      "",
      brief.summary,
      "",
      "Confirmed requirements:",
      ...brief.confirmed.map((r) => `- ${r.statement}`),
      "",
      "Unclear requirements:",
      ...brief.unclear.map((r) => `- ${r.statement}`),
      "",
      "Missing information:",
      ...brief.missing.map((r) => `- ${r.statement}`),
      "",
      "Clarification questions:",
      ...brief.questions.map((q) => `- ${q.question}`),
      "",
      "Deliverables:",
      ...brief.deliverables.map((d) => `- ${d.item}: ${d.completion_criteria}`),
      "",
      "Insights:",
      "Ambiguities:",
      ...(brief.ambiguities?.length ? brief.ambiguities.map((a) => `- ${a.phrase} — ${a.reason}`) : ["- None"]),
      "Contradictions:",
      ...(brief.contradictions?.length ? brief.contradictions.map((c) => `- ${c.statement_a} vs ${c.statement_b} — ${c.explanation}`) : ["- None"]),
      "Scope creep:",
      ...(brief.scope_creep?.length ? brief.scope_creep.map((s) => `- ${s.phrase} — ${s.reason}`) : ["- None"]),
      "Risks:",
      ...(brief.risks?.length ? brief.risks.map((r) => `- ${r.kind}: ${r.description}`) : ["- None"]),
    ].join("\n");
    try {
      await copyToClipboard(text);
      setCopyStatus("copied");
    } catch (e) {
      setCopyStatus("error");
      setCopyError(e instanceof Error ? e.message : "Failed to copy to clipboard.");
    }
  };

  const printBrief = () => {
    window.print();
  };

  const storageKey = brief ? `briefready-checklist-${hashString(brief.raw_request || raw)}` : "";

  const toggle = (index: number) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      if (storageKey) saveChecklist(storageKey, next);
      return next;
    });
  };

  const startEdit = () => {
    if (brief) {
      setEditBrief({ ...brief });
      setEditing(true);
      setSaveError(null);
    }
  };

  const cancelEdit = () => {
    setEditing(false);
    setEditBrief(null);
    setSaveError(null);
  };

  const saveEdit = async () => {
    if (!editBrief || !id) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateBrief(id, editBrief);
      setBrief(updated);
      setRaw(updated.raw_request);
      setEditing(false);
      setEditBrief(null);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const toggleVersions = async () => {
    if (!showVersions && id) {
      try {
        const v = await listVersions(id);
        setVersions(v);
      } catch {
        // ignore
      }
    }
    setShowVersions((s) => !s);
  };

  const viewVersion = async (vn: number) => {
    if (!id) return;
    try {
      const v = await getVersion(id, vn);
      setBrief(v);
      setRaw(v.raw_request);
      setViewingVersion(vn);
    } catch {
      // ignore
    }
  };

  const restoreVer = async (vn: number) => {
    if (!id) return;
    try {
      const v = await restoreVersion(id, vn);
      setBrief(v);
      setRaw(v.raw_request);
      setViewingVersion(null);
      const vs = await listVersions(id);
      setVersions(vs);
    } catch {
      // ignore
    }
  };

  const handleRefine = async () => {
    if (!id || !brief) return;
    setRefiningLoading(true);
    setRefinementError(null);
    try {
      const answers = Object.entries(refinementAnswers)
        .filter(([, a]) => a.trim().length > 0)
        .map(([question_id, answer]) => ({ question_id, answer }));
      const result = await refineBrief(id, {
        raw_request: refinementClientResponse.trim() ? undefined : undefined,
        client_response: refinementClientResponse.trim() || undefined,
        answers,
        sections_to_regenerate: refinementSections,
      });
      setBrief(result.brief);
      setRaw(result.brief.raw_request);
      setChangeDiff(result.diff);
      setRefinementClientResponse("");
      setRefinementAnswers({});
    } catch (e) {
      setRefinementError(e instanceof ApiError ? e.message : "Refinement failed.");
    } finally {
      setRefiningLoading(false);
    }
  };

  const handleAnalyzeClientResponse = async () => {
    if (!id || !refinementClientResponse.trim()) return;
    try {
      const analysis = await analyzeClientResponse(id, {
        raw_request: undefined,
        client_response: refinementClientResponse,
        answers: [],
        sections_to_regenerate: [],
      });
      setClientAnalysis(analysis);
    } catch (e) {
      setRefinementError(e instanceof ApiError ? e.message : "Analysis failed.");
    }
  };

  const downloadPdf = async () => {
    if (!id) return;
    setExportingPdf(true);
    try {
      const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/export/pdf`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("PDF export failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${brief?.project_title || "brief"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      // ignore
    } finally {
      setExportingPdf(false);
    }
  };

  const downloadDocx = async () => {
    if (!id) return;
    setExportingDocx(true);
    try {
      const res = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(id)}/export/docx`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("DOCX export failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${brief?.project_title || "brief"}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      // ignore
    } finally {
      setExportingDocx(false);
    }
  };

  const handleShare = async () => {
    if (!id) return;
    setSharing(true);
    setShareError(null);
    setCopied(false);
    try {
      const res = await createShareLink(id);
      const full = `${window.location.origin}${res.url}`;
      setShareLink(full);
      await copyToClipboard(full);
      setCopied(true);
    } catch (e) {
      setShareError(e instanceof ApiError ? e.message : (e instanceof Error ? e.message : "Failed to create share link."));
    } finally {
      setSharing(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareLink) return;
    try {
      await copyToClipboard(shareLink);
      setCopied(true);
      setShareError(null);
    } catch (e) {
      setCopied(false);
      setShareError("Could not copy to clipboard. You can select the link manually.");
    }
  };

  const handleApproval = async (requirementId: string, status: "pending" | "approved" | "rejected") => {
    if (!id) return;
    try {
      const updated = await setApproval(id, requirementId, status);
      setBrief(updated);
    } catch (e) {
      // ignore
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F5F0] p-8" aria-busy="true" aria-label="Loading brief">
        <div role="status" aria-live="polite" className="space-y-4 max-w-4xl mx-auto">
          <div className="h-8 bg-[#E3DFD6] rounded animate-pulse w-1/2" aria-hidden="true" />
          <div className="h-4 bg-[#E3DFD6] rounded animate-pulse w-3/4" aria-hidden="true" />
          <div className="h-4 bg-[#E3DFD6] rounded animate-pulse w-2/3" aria-hidden="true" />
          <p className="text-sm text-[#6B665C]">Loading brief…</p>
        </div>
      </main>
    );
  }

  if (error || !brief) {
    return (
      <main className="min-h-screen bg-[#F7F5F0] p-8">
        <h1 className="text-2xl font-semibold text-[#1C1C1C]">{error || "No brief loaded"}</h1>
        <Link to="/" className="text-[#7A8B6F] underline mt-2 inline-block focus:outline-none focus:ring-2 focus:ring-[#7A8B6F] rounded px-1">
          Go back
        </Link>
      </main>
    );
  }

  const allHighlights = [
    ...brief.confirmed.flatMap((r) => r.evidence.map((e) => ({ start: e.start, end: e.end }))),
    ...brief.unclear.flatMap((r) => r.evidence.map((e) => ({ start: e.start, end: e.end }))),
  ];

  const total = brief.deliverables.length;
  const doneCount = completed.size;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <main ref={mainRef} tabIndex={-1} className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C]" aria-labelledby="brief-heading">
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-8">
        <header className="border-b border-[#E3DFD6] pb-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-[0.2em] text-[#7A8B6F] mb-2">Project Brief</p>
              <h1 id="brief-heading" className="font-heading text-3xl md:text-4xl font-medium tracking-tight">{brief.project_title}</h1>
              <p className="mt-3 text-[#6B665C] leading-relaxed">{brief.summary}</p>
            </div>
            <div className="flex gap-2 no-print flex-wrap">
              <button onClick={startEdit} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                Edit
              </button>
              <button onClick={downloadPdf} disabled={exportingPdf} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors disabled:opacity-50">
                {exportingPdf ? "Exporting…" : "PDF"}
              </button>
              <button onClick={downloadDocx} disabled={exportingDocx} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors disabled:opacity-50">
                {exportingDocx ? "Exporting…" : "DOCX"}
              </button>
              <button onClick={copyBrief} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                {copyStatus === "copied" ? "Copied" : copyStatus === "error" ? "Copy failed" : "Copy"}
              </button>
              <button onClick={printBrief} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                Print
              </button>
              <button onClick={handleShare} disabled={sharing} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors disabled:opacity-50">
                {sharing ? "Sharing…" : "Share"}
              </button>
              <button onClick={toggleVersions} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                Versions
              </button>
              <Link to="/" className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                New brief
              </Link>
            </div>
          </div>
        </header>

        {viewingVersion !== null && (
          <div className="rounded-md border border-[#B8A88A]/40 bg-[#F5F0E6] p-3 text-sm text-[#6B665C]">
            Viewing version {viewingVersion}. <button onClick={() => { setViewingVersion(null); if (id) getBrief(id).then((d) => { setBrief(d); setRaw(d.raw_request); }); }} className="underline">Back to current</button>
          </div>
        )}

        {shareLink && (
          <div className="rounded-md border border-[#7A8B6F]/40 bg-[#E6EBE3] p-3 text-sm text-[#1C1C1C] space-y-2">
            <p>
              {copied ? "Share link copied to clipboard." : "Share link created:"}
              {" "}<span className="font-mono text-xs break-all">{shareLink}</span>
            </p>
            <button onClick={copyShareLink} className="text-xs text-[#7A8B6F] underline">
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        )}

        {shareError && <p role="alert" className="text-sm text-[#A2544A]">{shareError}</p>}

        {copyStatus === "copied" && (
          <div className="rounded-md border border-[#7A8B6F]/40 bg-[#E6EBE3] p-3 text-sm text-[#1C1C1C]">
            Brief copied to clipboard, including requirements, questions, deliverables and insights.
          </div>
        )}
        {copyStatus === "error" && (
          <p role="alert" className="text-sm text-[#A2544A]">{copyError || "Failed to copy to clipboard."}</p>
        )}

        {editing && editBrief && (
          <section className="rounded-lg border border-[#E3DFD6] bg-white p-6 space-y-4">
            <h2 className="font-heading text-xl font-medium">Edit brief</h2>
            <label className="block text-sm text-[#6B665C]">Title
              <input className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" value={editBrief.project_title} onChange={(e) => setEditBrief({ ...editBrief, project_title: e.target.value })} />
            </label>
            <label className="block text-sm text-[#6B665C]">Summary
              <textarea className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" rows={3} value={editBrief.summary} onChange={(e) => setEditBrief({ ...editBrief, summary: e.target.value })} />
            </label>
            <label className="block text-sm text-[#6B665C]">Original request
              <textarea className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" rows={3} value={editBrief.raw_request} onChange={(e) => setEditBrief({ ...editBrief, raw_request: e.target.value })} />
            </label>
            {saveError && <p role="alert" className="text-sm text-[#A2544A]">{saveError}</p>}
            <div className="flex gap-2">
              <button onClick={saveEdit} disabled={saving} className="rounded-md bg-[#1C1C1C] px-4 py-2 text-sm text-[#F7F5F0] hover:bg-[#7A8B6F] disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
              <button onClick={cancelEdit} className="rounded-md border border-[#E3DFD6] bg-white px-4 py-2 text-sm text-[#6B665C] hover:text-[#1C1C1C]">
                Cancel
              </button>
            </div>
          </section>
        )}

        {showVersions && (
          <section className="rounded-lg border border-[#E3DFD6] bg-white p-6 space-y-3">
            <h2 className="font-heading text-xl font-medium">Version history</h2>
            {versions.length === 0 ? (
              <p className="text-sm text-[#6B665C]">No versions yet.</p>
            ) : (
              <ul className="space-y-2">
                {versions.map((v) => (
                  <li key={v.version_number} className="flex items-center justify-between text-sm">
                    <span className="text-[#1C1C1C]">Version {v.version_number} · {new Date(v.created_at).toLocaleString()}</span>
                    <span className="flex gap-2">
                      <button onClick={() => viewVersion(v.version_number)} className="text-[#7A8B6F] underline">View</button>
                      <button onClick={() => restoreVer(v.version_number)} className="text-[#6B665C] underline">Restore</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
          <section aria-labelledby="source-heading">
            <h2 id="source-heading" className="font-heading text-xl font-medium">Original request</h2>
          <SourceViewer source={raw} highlights={allHighlights} activeStart={active?.start ?? null} activeEnd={active?.end ?? null} />
        </section>

        {[
          { title: "Confirmed requirements", items: brief.confirmed, variant: "confirmed" as const },
          { title: "Unclear requirements", items: brief.unclear, variant: "unclear" as const },
          { title: "Missing information", items: brief.missing, variant: "missing" as const },
        ].map(({ title, items, variant }) => (
          <section key={title} aria-labelledby={`${variant}-heading`}>
            <h2 id={`${variant}-heading`} className="font-heading text-xl font-medium">{title}</h2>
            <ul className="mt-3 space-y-2">
              {items.map((item) => (
                <RequirementCard key={item.id} item={item} variant={variant} onHighlight={(s, e) => setActive({ start: s, end: e })} onApprove={handleApproval} />
              ))}
            </ul>
          </section>
        ))}

        {((brief.ambiguities?.length ?? 0) > 0 || (brief.contradictions?.length ?? 0) > 0 || (brief.scope_creep?.length ?? 0) > 0 || (brief.risks?.length ?? 0) > 0) && (
          <section aria-labelledby="insights-heading" className="rounded-lg border border-[#E3DFD6] bg-white p-6 space-y-4">
            <h2 id="insights-heading" className="font-heading text-xl font-medium">Analysis insights</h2>

            {((brief.ambiguities ?? []).length > 0) && (
              <div>
                <h3 className="font-medium text-[#1C1C1C] mb-1">Ambiguities</h3>
                <ul className="space-y-1">
                  {brief.ambiguities?.map((a, i) => (
                    <li key={i} className="text-sm text-[#6B665C]">
                      <span className="font-medium text-[#8B7A5F]">“{a.phrase}”</span> — {a.reason}. <span className="text-[#7A8B6F]">{a.clarification_question}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {((brief.contradictions ?? []).length > 0) && (
              <div>
                <h3 className="font-medium text-[#1C1C1C] mb-1">Contradictions</h3>
                <ul className="space-y-1">
                  {brief.contradictions?.map((c, i) => (
                    <li key={i} className="text-sm text-[#6B665C]">
                      <span className="font-medium text-[#A2544A]">“{c.statement_a}”</span> vs <span className="font-medium text-[#A2544A]">“{c.statement_b}”</span> — {c.explanation}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {((brief.scope_creep ?? []).length > 0) && (
              <div>
                <h3 className="font-medium text-[#1C1C1C] mb-1">Scope creep</h3>
                <ul className="space-y-1">
                  {brief.scope_creep?.map((s, i) => (
                    <li key={i} className="text-sm text-[#6B665C]">
                      <span className="font-medium text-[#8B7A5F]">“{s.phrase}”</span> — {s.reason}. <span className="text-[#7A8B6F]">{s.clarification_question}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {((brief.risks ?? []).length > 0) && (
              <div>
                <h3 className="font-medium text-[#1C1C1C] mb-1">Risks</h3>
                <ul className="space-y-1">
                  {brief.risks?.map((r, i) => (
                    <li key={i} className="text-sm text-[#6B665C]">
                      <span className="font-medium text-[#7A8B6F]">{r.kind}</span> — {r.description} <span className="text-[#6B665C]/70">(source: {r.source})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading" className="font-heading text-xl font-medium">Clarification questions</h2>
          <ul className="mt-3 space-y-2">
            {brief.questions.map((q) => (
              <li key={q.id} className="rounded-md bg-white p-4 border border-[#E3DFD6]">
                <span className="text-xs uppercase tracking-wide text-[#7A8B6F]">{q.priority} priority</span>
                <p className="mt-1 text-[#1C1C1C]">{q.question}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="deliverables-heading">
          <h2 id="deliverables-heading" className="font-heading text-xl font-medium">Deliverables checklist</h2>
          <div className="mt-3 mb-4">
            <div className="flex items-center justify-between text-sm text-[#6B665C] mb-1">
              <span>{doneCount} of {total} completed</span>
              <span>{pct}%</span>
            </div>
            <div className="w-full h-2 bg-[#E3DFD6] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#7A8B6F] transition-all duration-300"
                style={{ width: `${pct}%` }}
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Deliverables completion percentage"
              />
            </div>
          </div>
          <ul className="space-y-2">
            {brief.deliverables.map((d, i) => {
              const isDone = completed.has(i);
              return (
                <li
                  key={d.id}
                  className={`rounded-md p-4 border flex items-start gap-3 transition-colors ${isDone ? "bg-[#E6EBE3] border-[#7A8B6F]/40" : "bg-white border-[#E3DFD6]"}`}
                >
                  <input
                    type="checkbox"
                    id={`deliverable-${i}`}
                    checked={isDone}
                    onChange={() => toggle(i)}
                    className="mt-1 h-4 w-4 rounded border-[#E3DFD6] text-[#7A8B6F] focus:ring-[#7A8B6F] cursor-pointer min-w-[16px] min-h-[16px]"
                    aria-label={`Mark ${d.item} as ${isDone ? "incomplete" : "complete"}`}
                  />
                  <label htmlFor={`deliverable-${i}`} className={`flex-1 cursor-pointer ${isDone ? "line-through text-[#6B665C]" : "text-[#1C1C1C]"}`}>
                    <p className="font-medium">{d.item}</p>
                    <p className="text-sm text-[#6B665C]">{d.completion_criteria}</p>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="refine-heading" className="rounded-lg border border-[#E3DFD6] bg-white p-6 space-y-4 no-print">
          <div className="flex items-center justify-between">
            <h2 id="refine-heading" className="font-heading text-xl font-medium">Refine this brief</h2>
            <button onClick={() => setRefining(!refining)} className="text-sm text-[#7A8B6F] underline">
              {refining ? "Hide" : "Show"} refinement panel
            </button>
          </div>

          {refining && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#6B665C] mb-1">Paste client response (optional)</label>
                <textarea
                  className="w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]"
                  rows={3}
                  value={refinementClientResponse}
                  onChange={(e) => setRefinementClientResponse(e.target.value)}
                  placeholder="Paste the client's reply here…"
                />
                {refinementClientResponse.trim() && (
                  <button onClick={handleAnalyzeClientResponse} className="mt-2 text-sm text-[#7A8B6F] underline">
                    Analyze response
                  </button>
                )}
              </div>

              {clientAnalysis && (
                <div className="rounded-md border border-[#E3DFD6] bg-[#F7F5F0] p-3 text-sm">
                  <p className="font-medium text-[#1C1C1C] mb-2">
                    {clientAnalysis.answered} answered · {clientAnalysis.partially_answered} partial · {clientAnalysis.unanswered} unanswered
                  </p>
                  <ul className="space-y-1">
                    {clientAnalysis.question_statuses.map((qs) => (
                      <li key={qs.question_id} className="text-[#6B665C]">
                        <span className={`font-medium ${qs.status === "answered" ? "text-[#7A8B6F]" : qs.status === "partially_answered" ? "text-[#B8A88A]" : "text-[#A2544A]"}`}>
                          {qs.status.replace("_", " ")}
                        </span>
                        : {qs.question}
                        {qs.matched_content && <span className="block text-xs italic mt-0.5">“{qs.matched_content}”</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {brief.questions.length > 0 && (
                <div>
                  <p className="text-sm text-[#6B665C] mb-2">Answer clarification questions:</p>
                  <div className="space-y-2">
                    {brief.questions.map((q) => (
                      <div key={q.id}>
                        <p className="text-sm text-[#1C1C1C]">{q.question}</p>
                        <input
                          type="text"
                          className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#1C1C1C]"
                          placeholder="Your answer…"
                          value={refinementAnswers[q.id] || ""}
                          onChange={(e) => setRefinementAnswers({ ...refinementAnswers, [q.id]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-sm text-[#6B665C] mb-2">Sections to regenerate:</p>
                <div className="flex flex-wrap gap-2">
                  {["requirements", "questions", "deliverables", "risks"].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setRefinementSections((prev) =>
                        prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]
                      )}
                      className={`rounded-full border px-3 py-1 text-xs ${refinementSections.includes(sec) ? "bg-[#7A8B6F] text-white border-[#7A8B6F]" : "border-[#E3DFD6] text-[#6B665C] hover:border-[#7A8B6F]"}`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              {refinementError && <p role="alert" className="text-sm text-[#A2544A]">{refinementError}</p>}

              {changeDiff && (
                <div className="rounded-md border border-[#E3DFD6] bg-[#F7F5F0] p-3 text-sm">
                  <p className="font-medium text-[#1C1C1C] mb-2">Changes detected</p>
                  {changeDiff.added.length > 0 && <p className="text-[#7A8B6F]">+ {changeDiff.added.length} added</p>}
                  {changeDiff.removed.length > 0 && <p className="text-[#A2544A]">− {changeDiff.removed.length} removed</p>}
                  {changeDiff.modified.length > 0 && <p className="text-[#B8A88A]">~ {changeDiff.modified.length} modified</p>}
                </div>
              )}

              <button
                onClick={handleRefine}
                disabled={refiningLoading}
                className="rounded-md bg-[#1C1C1C] px-4 py-2 text-sm text-[#F7F5F0] hover:bg-[#7A8B6F] disabled:opacity-50"
              >
                {refiningLoading ? "Refining…" : "Refine brief"}
              </button>
            </div>
          )}
        </section>

        <footer className="pt-8 border-t border-[#E3DFD6] text-xs text-[#6B665C]">
          BriefReady · Evidence-backed briefs
        </footer>
      </div>
    </main>
  );
}