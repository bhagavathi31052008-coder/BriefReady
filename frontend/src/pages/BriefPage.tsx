import { useEffect, useState, useRef } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import type { BriefResponse, Requirement } from "../types/brief";
import { getBrief, ApiError } from "../lib/api";
import { Badge } from "../components/ui/badge";
import { SourceViewer } from "../components/SourceViewer";

const variantStyles: Record<string, string> = {
  confirmed: "border-green-300 bg-green-50/40",
  unclear: "border-amber-300 bg-amber-50/40",
  missing: "border-red-300 bg-red-50/40",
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

function RequirementCard({ item, variant, onHighlight }: {
  item: Requirement;
  variant: "confirmed" | "unclear" | "missing";
  onHighlight: (start: number, end: number) => void;
}) {
  return (
    <li className={`rounded-md p-4 border ${variantStyles[variant]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-neutral-900">{item.statement}</p>
        <Badge variant={variant}>{variantLabels[variant]}</Badge>
      </div>
      {item.evidence?.length ? (
        <ul className="mt-2 space-y-1">
          {item.evidence.map((e, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onHighlight(e.start, e.end)}
                className="text-sm italic text-neutral-700 hover:text-neutral-900 underline decoration-dotted focus:outline-none focus:ring-2 focus:ring-neutral-400 rounded px-0.5 text-left min-h-[24px]"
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
  const [completed, setCompleted] = useState<Set<number>>(new Set());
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

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-50 p-8" aria-busy="true" aria-label="Loading brief">
        <div role="status" aria-live="polite" className="space-y-4 max-w-4xl mx-auto">
          <div className="h-8 bg-neutral-200 rounded animate-pulse w-1/2" aria-hidden="true" />
          <div className="h-4 bg-neutral-200 rounded animate-pulse w-3/4" aria-hidden="true" />
          <div className="h-4 bg-neutral-200 rounded animate-pulse w-2/3" aria-hidden="true" />
          <p className="text-sm text-neutral-500">Loading brief…</p>
        </div>
      </main>
    );
  }

  if (error || !brief) {
    return (
      <main className="min-h-screen bg-neutral-50 p-8">
        <h1 className="text-2xl font-semibold">{error || "No brief loaded"}</h1>
        <Link to="/" className="text-neutral-600 underline mt-2 inline-block focus:outline-none focus:ring-2 focus:ring-neutral-400 rounded px-1">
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
    <main ref={mainRef} tabIndex={-1} className="min-h-screen bg-neutral-50 text-neutral-900" aria-labelledby="brief-heading">
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-6">
        <h1 id="brief-heading" className="text-3xl font-semibold tracking-tight">{brief.project_title}</h1>
        <p className="text-neutral-600">{brief.summary}</p>

        <section aria-labelledby="source-heading">
          <h2 id="source-heading" className="text-xl font-semibold">Original request</h2>
          <SourceViewer source={raw} highlights={allHighlights} activeStart={active?.start ?? null} activeEnd={active?.end ?? null} />
        </section>

        {[
          { title: "Confirmed requirements", items: brief.confirmed, variant: "confirmed" as const },
          { title: "Unclear requirements", items: brief.unclear, variant: "unclear" as const },
          { title: "Missing information", items: brief.missing, variant: "missing" as const },
        ].map(({ title, items, variant }) => (
          <section key={title} aria-labelledby={`${variant}-heading`}>
            <h2 id={`${variant}-heading`} className="text-xl font-semibold">{title}</h2>
            <ul className="mt-2 space-y-2">
              {items.map((item) => (
                <RequirementCard key={item.id} item={item} variant={variant} onHighlight={(s, e) => setActive({ start: s, end: e })} />
              ))}
            </ul>
          </section>
        ))}

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading" className="text-xl font-semibold">Clarification questions</h2>
          <ul className="mt-2 space-y-2">
            {brief.questions.map((q) => (
              <li key={q.id} className="rounded-md bg-white p-4 border border-neutral-200">
                <span className="text-xs uppercase text-neutral-500">{q.priority}</span>
                <p className="mt-1">{q.question}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="deliverables-heading">
          <h2 id="deliverables-heading" className="text-xl font-semibold">Deliverables checklist</h2>
          <div className="mt-2 mb-3">
            <div className="flex items-center justify-between text-sm text-neutral-600 mb-1">
              <span>{doneCount} of {total} completed</span>
              <span>{pct}%</span>
            </div>
            <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all duration-300"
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
                  className={`rounded-md p-4 border flex items-start gap-3 transition-colors ${isDone ? "bg-green-50 border-green-200" : "bg-white border-neutral-200"}`}
                >
                  <input
                    type="checkbox"
                    id={`deliverable-${i}`}
                    checked={isDone}
                    onChange={() => toggle(i)}
                    className="mt-1 h-4 w-4 rounded border-neutral-300 text-green-600 focus:ring-green-500 cursor-pointer min-w-[16px] min-h-[16px]"
                    aria-label={`Mark ${d.item} as ${isDone ? "incomplete" : "complete"}`}
                  />
                  <label htmlFor={`deliverable-${i}`} className={`flex-1 cursor-pointer ${isDone ? "line-through text-neutral-500" : "text-neutral-900"}`}>
                    <p className="font-medium">{d.item}</p>
                    <p className="text-sm text-neutral-600">{d.completion_criteria}</p>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
