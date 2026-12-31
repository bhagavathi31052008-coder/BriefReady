import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { submitBrief, ApiError, API_BASE } from "../lib/api";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

const EXAMPLES = [
  { label: "Task manager", text: "We need an app for our team to manage tasks and stuff, maybe with notifications." },
  { label: "Client portal", text: "Build a client portal where customers can view invoices, submit support tickets, and track project progress." },
  { label: "Booking app", text: "Create a booking app for a fitness studio with class schedules, member profiles, and payment processing." },
];

export default function IntakePage() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCategory, setErrorCategory] = useState<string | null>(null);
  const navigate = useNavigate();
  const errorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const checkHealth = async () => {
    setStatus("checking");
    try {
      const r = await fetch(`${API_BASE}/api/health`);
      setStatus(r.ok ? "ok" : "error");
    } catch {
      setStatus("error");
    }
  };

  const analyze = async () => {
    if (loading) return;
    setError(null);
    setErrorCategory(null);
    if (text.trim().length < 10) {
      setError("Please enter at least 10 characters.");
      setErrorCategory("validation");
      return;
    }
    setLoading(true);
    try {
      const brief = await submitBrief({ raw_request: text });
      navigate(`/brief/${brief.id}`, { state: { brief, raw: text } });
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setErrorCategory(e.category);
      } else {
        setError("An unexpected error occurred. Please try again.");
        setErrorCategory("unknown");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (error && errorRef.current) {
      errorRef.current.focus();
    }
  }, [error]);

  const retry = () => {
    setError(null);
    setErrorCategory(null);
    analyze();
  };

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded focus:shadow focus:ring-2 focus:ring-[#7A8B6F]">
        Skip to main content
      </a>
      <main id="main-content" className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C]" tabIndex={-1}>
        <header className="border-b border-[#E3DFD6] bg-white/70 backdrop-blur">
          <div className="mx-auto max-w-6xl px-6 py-5 flex items-center justify-between">
            <span className="font-heading text-xl font-medium tracking-tight">BriefReady</span>
            <div className="flex items-center gap-4">
              <a href="/dashboard" className="text-sm text-[#6B665C] hover:text-[#1C1C1C]">Dashboard</a>
              <button onClick={checkHealth} className="flex items-center gap-2 text-sm text-[#6B665C] hover:text-[#1C1C1C] focus:outline-none focus:ring-2 focus:ring-[#7A8B6F] rounded px-2 py-1" aria-label="Check backend connection status">
              <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${status === "ok" ? "bg-[#7A8B6F]" : status === "error" ? "bg-[#B8A88A]" : "bg-[#C9C4B8]"}`} />
              <span>
                {status === "ok" ? "All systems operational" : status === "error" ? "Service temporarily unavailable" : "Checking backend…"}
              </span>
            </button>
          </div>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-6 pt-16 pb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-[#7A8B6F] mb-4">Project Brief Review</p>
          <h1 className="font-heading text-5xl md:text-6xl font-medium leading-[1.05] tracking-tight max-w-4xl">
            Turn vague requests into <em className="italic text-[#7A8B6F]">crystal-clear</em> project briefs.
          </h1>
          <p className="mt-6 text-lg text-[#6B665C] max-w-2xl leading-relaxed">
            BriefReady transforms a raw client message into an evidence-backed brief: confirmed requirements, open questions, missing information, and a deliverables checklist — before you write a line of code.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm text-[#6B665C]">
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#7A8B6F]" />Evidence-backed requirements</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#7A8B6F]" />Scope clarity</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#7A8B6F]" />Clarification questions</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#7A8B6F]" />Structured deliverables</span>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 pb-20" aria-labelledby="page-heading">
          <h2 id="page-heading" className="sr-only">Client request</h2>
          <Card>
            <CardHeader><CardTitle>Client request</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setText(ex.text)}
                    disabled={loading}
                    className="rounded-full border border-[#E3DFD6] bg-[#F7F5F0] px-3 py-1 text-xs text-[#6B665C] hover:border-[#7A8B6F] hover:text-[#1C1C1C] transition-colors disabled:opacity-50"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
              <Textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the client's request..."
                className="min-h-[200px]"
                maxLength={20000}
                disabled={loading}
                aria-label="Client request input"
                aria-describedby="char-count privacy-notice"
              />
              <div id="char-count" className="flex items-center justify-between text-sm text-[#6B665C]">
                <span>{text.length} / 20000</span>
                <button className="underline focus:outline-none focus:ring-2 focus:ring-[#7A8B6F] rounded px-1" onClick={() => setText(EXAMPLES[0].text)} disabled={loading} aria-label="Use example request">
                  Use example
                </button>
              </div>

              {loading && (
                <div role="status" aria-live="polite" aria-label="Analyzing request" className="space-y-2">
                  <div className="h-4 bg-[#E3DFD6] rounded animate-pulse w-3/4" aria-hidden="true" />
                  <div className="h-4 bg-[#E3DFD6] rounded animate-pulse w-1/2" aria-hidden="true" />
                  <div className="h-4 bg-[#E3DFD6] rounded animate-pulse w-5/6" aria-hidden="true" />
                  <p className="text-sm text-[#6B665C] text-center mt-2">Analyzing your request…</p>
                </div>
              )}

              {error && !loading && (
                <div
                  ref={errorRef}
                  role="alert"
                  tabIndex={-1}
                  className="rounded-md bg-[#F5E6E6] border border-[#A2544A]/30 p-3 text-sm text-[#A2544A] focus:outline-none"
                >
                  <p>{error}</p>
                  {(errorCategory === "network" || errorCategory === "server" || errorCategory === "rate_limit") && (
                    <button
                      onClick={retry}
                      className="mt-2 text-[#A2544A] underline font-medium hover:text-[#8B3F37] focus:outline-none focus:ring-2 focus:ring-[#A2544A] rounded px-1"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              <Button className="w-full min-h-[44px]" onClick={analyze} disabled={loading || text.trim().length < 10} aria-busy={loading}>
                {loading ? "Analyzing…" : "Analyze Request"}
              </Button>
              <p id="privacy-notice" className="text-xs text-[#6B665C]">Your request is processed by our AI service. Do not include sensitive personal data.</p>
            </CardContent>
          </Card>
        </section>

        <footer className="border-t border-[#E3DFD6] py-8 text-center text-xs text-[#6B665C]">
          BriefReady · Evidence-backed briefs
        </footer>
      </main>
    </>
  );
}