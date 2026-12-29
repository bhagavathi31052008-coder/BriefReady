import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { submitBrief, ApiError } from "../lib/api";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

const EXAMPLE = "We need an app for our team to manage tasks and stuff, maybe with notifications.";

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
      const r = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/health`);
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
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded focus:shadow focus:ring-2 focus:ring-neutral-400">
        Skip to main content
      </a>
      <main id="main-content" className="min-h-screen bg-neutral-50 text-neutral-900" tabIndex={-1}>
        <header className="border-b border-neutral-200 bg-white">
          <div className="mx-auto max-w-3xl px-6 py-4 flex items-center justify-between">
            <span className="font-semibold tracking-tight">BriefReady</span>
            <button onClick={checkHealth} className="text-sm text-neutral-600 hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400 rounded px-2 py-1" aria-label="Check backend connection status">
              Backend: {status === "idle" ? "unknown" : status}
            </button>
          </div>
        </header>
        <section className="mx-auto max-w-3xl px-6 py-16" aria-labelledby="page-heading">
          <h1 id="page-heading" className="text-3xl font-semibold tracking-tight">Turn vague client requests into clear project scope.</h1>
          <p className="mt-3 text-neutral-600">
            BriefReady analyzes a client request and produces confirmed requirements, unclear items, missing information, evidence, clarification questions, and a deliverables checklist.
          </p>
          <Card className="mt-8">
            <CardHeader><CardTitle>Client request</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the client's request..."
                className="min-h-[180px]"
                maxLength={20000}
                disabled={loading}
                aria-label="Client request input"
                aria-describedby="char-count privacy-notice"
              />
              <div id="char-count" className="flex items-center justify-between text-sm text-neutral-500">
                <span>{text.length} / 20000</span>
                <button className="underline focus:outline-none focus:ring-2 focus:ring-neutral-400 rounded px-1" onClick={() => setText(EXAMPLE)} disabled={loading} aria-label="Use example request">
                  Use example
                </button>
              </div>

              {loading && (
                <div role="status" aria-live="polite" aria-label="Analyzing request" className="space-y-2">
                  <div className="h-4 bg-neutral-200 rounded animate-pulse w-3/4" aria-hidden="true" />
                  <div className="h-4 bg-neutral-200 rounded animate-pulse w-1/2" aria-hidden="true" />
                  <div className="h-4 bg-neutral-200 rounded animate-pulse w-5/6" aria-hidden="true" />
                  <p className="text-sm text-neutral-500 text-center mt-2">Analyzing your request…</p>
                </div>
              )}

              {error && !loading && (
                <div
                  ref={errorRef}
                  role="alert"
                  tabIndex={-1}
                  className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700 focus:outline-none"
                >
                  <p>{error}</p>
                  {(errorCategory === "network" || errorCategory === "server" || errorCategory === "rate_limit") && (
                    <button
                      onClick={retry}
                      className="mt-2 text-red-800 underline font-medium hover:text-red-900 focus:outline-none focus:ring-2 focus:ring-red-400 rounded px-1"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              <Button className="w-full min-h-[44px]" onClick={analyze} disabled={loading || text.trim().length < 10} aria-busy={loading}>
                {loading ? "Analyzing…" : "Analyze Request"}
              </Button>
              <p id="privacy-notice" className="text-xs text-neutral-400">Your request is processed by our AI service. Do not include sensitive personal data.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </>
  );
}
