import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import type { BriefResponse } from "../types/brief";
import { getSharedBrief, ApiError } from "../lib/api";

export default function SharedBriefPage() {
  const { token } = useParams<{ token: string }>();
  const [brief, setBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("No share token provided.");
      setLoading(false);
      return;
    }
    setLoading(true);
    getSharedBrief(token)
      .then((data) => setBrief(data))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load shared brief."))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F5F0] p-8" aria-busy="true">
        <p className="text-sm text-[#6B665C]">Loading shared brief…</p>
      </main>
    );
  }

  if (error || !brief) {
    return (
      <main className="min-h-screen bg-[#F7F5F0] p-8">
        <h1 className="text-2xl font-semibold text-[#1C1C1C]">{error || "Shared brief not found"}</h1>
        <Link to="/" className="text-[#7A8B6F] underline mt-2 inline-block">Go home</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C]">
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-8">
        <header className="border-b border-[#E3DFD6] pb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-[#7A8B6F] mb-2">Shared Project Brief</p>
          <h1 className="font-heading text-3xl md:text-4xl font-medium tracking-tight">{brief.project_title}</h1>
          <p className="mt-3 text-[#6B665C] leading-relaxed">{brief.summary}</p>
        </header>

        {[
          { title: "Confirmed requirements", items: brief.confirmed },
          { title: "Unclear requirements", items: brief.unclear },
          { title: "Missing information", items: brief.missing },
        ].map(({ title, items }) => (
          <section key={title}>
            <h2 className="font-heading text-xl font-medium">{title}</h2>
            <ul className="mt-3 space-y-2">
              {items.map((item) => (
                <li key={item.id} className="rounded-md p-4 border border-[#E3DFD6] bg-white">
                  <p className="font-medium text-[#1C1C1C]">{item.statement}</p>
                  {item.evidence?.length ? (
                    <ul className="mt-2 space-y-1">
                      {item.evidence.map((e, i) => (
                        <li key={i} className="text-sm italic text-[#6B665C]">“{e.quote}”</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="font-heading text-xl font-medium">Clarification questions</h2>
          <ul className="mt-3 space-y-2">
            {brief.questions.map((q) => (
              <li key={q.id} className="rounded-md bg-white p-4 border border-[#E3DFD6]">
                <span className="text-xs uppercase tracking-wide text-[#7A8B6F]">{q.priority} priority</span>
                <p className="mt-1 text-[#1C1C1C]">{q.question}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-xl font-medium">Deliverables</h2>
          <ul className="mt-3 space-y-2">
            {brief.deliverables.map((d) => (
              <li key={d.id} className="rounded-md p-4 border border-[#E3DFD6] bg-white">
                <p className="font-medium">{d.item}</p>
                <p className="text-sm text-[#6B665C]">{d.completion_criteria}</p>
              </li>
            ))}
          </ul>
        </section>

        <footer className="pt-8 border-t border-[#E3DFD6] text-xs text-[#6B665C]">
          BriefReady · Read-only shared view
        </footer>
      </div>
    </main>
  );
}