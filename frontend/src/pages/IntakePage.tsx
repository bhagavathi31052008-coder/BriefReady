import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { submitBrief } from "../lib/api";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

const EXAMPLE = "We need an app for our team to manage tasks and stuff, maybe with notifications.";

export default function IntakePage() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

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
    setError(null);
    if (text.trim().length < 10) {
      setError("Please enter at least 10 characters.");
      return;
    }
    setLoading(true);
    try {
      const brief = await submitBrief({ raw_request: text });
      navigate("/brief/result", { state: { brief, raw: text } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-3xl px-6 py-4 flex items-center justify-between">
          <span className="font-semibold tracking-tight">BriefReady</span>
          <button onClick={checkHealth} className="text-sm text-neutral-600 hover:text-neutral-900">
            Backend: {status === "idle" ? "unknown" : status}
          </button>
        </div>
      </header>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Turn vague client requests into clear project scope.</h1>
        <p className="mt-3 text-neutral-600">
          BriefReady analyzes a client request and produces confirmed requirements, unclear items, missing information, evidence, clarification questions, and a deliverables checklist.
        </p>
        <Card className="mt-8">
          <CardHeader><CardTitle>Client request</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Describe the client's request..."
              className="min-h-[180px]"
              maxLength={20000}
            />
            <div className="flex items-center justify-between text-sm text-neutral-500">
              <span>{text.length} / 20000</span>
              <button className="underline" onClick={() => setText(EXAMPLE)}>Use example</button>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button className="w-full" onClick={analyze} disabled={loading}>
              {loading ? "Analyzing..." : "Analyze Request"}
            </Button>
            <p className="text-xs text-neutral-400">Your request is processed by our AI service. Do not include sensitive personal data.</p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
