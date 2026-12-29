import { useLocation } from "react-router-dom";
import type { BriefResponse, Requirement } from "../types/brief";

function RequirementsList({ items }: { items: Requirement[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map((r) => (
        <li key={r.id} className="rounded-md bg-white p-4 border border-neutral-200">
          <p className="font-medium">{r.statement}</p>
          {r.evidence?.length ? (
            <ul className="mt-2 text-sm text-neutral-600">
              {r.evidence.map((e, i) => (
                <li key={i} className="italic">“{e.quote}”</li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function BriefPage() {
  const location = useLocation() as { state?: { brief?: BriefResponse; raw?: string } };
  const brief = location.state?.brief;
  const raw = location.state?.raw ?? "";
  if (!brief) {
    return (
      <main className="min-h-screen bg-neutral-50 p-8">
        <h1 className="text-2xl font-semibold">No brief loaded</h1>
        <a href="/" className="text-neutral-600 underline">Go back</a>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{brief.project_title}</h1>
        <p className="text-neutral-600">{brief.summary}</p>
        <section>
          <h2 className="text-xl font-semibold">Original request</h2>
          <pre className="mt-2 whitespace-pre-wrap rounded-md bg-white p-4 border border-neutral-200 text-sm">{raw}</pre>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Confirmed requirements</h2>
          <RequirementsList items={brief.confirmed} />
        </section>
        <section>
          <h2 className="text-xl font-semibold">Unclear requirements</h2>
          <RequirementsList items={brief.unclear} />
        </section>
        <section>
          <h2 className="text-xl font-semibold">Missing information</h2>
          <RequirementsList items={brief.missing} />
        </section>
        <section>
          <h2 className="text-xl font-semibold">Clarification questions</h2>
          <ul className="mt-2 space-y-2">
            {brief.questions.map((q) => (
              <li key={q.id} className="rounded-md bg-white p-4 border border-neutral-200">
                <span className="text-xs uppercase text-neutral-500">{q.priority}</span>
                <p className="mt-1">{q.question}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Deliverables checklist</h2>
          <ul className="mt-2 space-y-2">
            {brief.deliverables.map((d) => (
              <li key={d.id} className="rounded-md bg-white p-4 border border-neutral-200">
                <p className="font-medium">{d.item}</p>
                <p className="text-sm text-neutral-600">{d.completion_criteria}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
