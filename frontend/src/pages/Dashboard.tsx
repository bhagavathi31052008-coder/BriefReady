import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listBriefs, deleteBrief, duplicateBrief } from "../lib/api";
import type { BriefSummary } from "../types/brief";
import { Button } from "../components/ui/button";

export default function Dashboard() {
  const [briefs, setBriefs] = useState<BriefSummary[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listBriefs(search, sort);
      setBriefs(data);
    } catch {
      setError("Failed to load briefs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    load();
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteBrief(id);
      setBriefs((prev) => prev.filter((b) => b.id !== id));
    } catch {
      setError("Failed to delete brief.");
    } finally {
      setConfirmId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const dup = await duplicateBrief(id);
      navigate(`/brief/${dup.id}`, { state: { brief: dup, raw: dup.raw_request } });
    } catch {
      setError("Failed to duplicate brief.");
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C]">
      <header className="border-b border-[#E3DFD6] bg-white/70 backdrop-blur">
        <div className="mx-auto max-w-6xl px-6 py-5 flex items-center justify-between">
          <span className="font-heading text-xl font-medium tracking-tight">BriefReady</span>
          <Button onClick={() => navigate("/")}>Create New Brief</Button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#7A8B6F] mb-2">Dashboard</p>
            <h1 className="font-heading text-3xl md:text-4xl font-medium tracking-tight">Your briefs</h1>
            <p className="mt-2 text-[#6B665C]">{briefs.length} total</p>
          </div>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or request…"
              className="rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C] w-64 focus:outline-none focus:ring-2 focus:ring-[#7A8B6F]/40"
              aria-label="Search briefs"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
              className="rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C] focus:outline-none focus:ring-2 focus:ring-[#7A8B6F]/40"
              aria-label="Sort briefs"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
            <Button type="submit">Search</Button>
          </form>
        </div>

        {error && <p role="alert" className="text-sm text-[#A2544A] mb-4">{error}</p>}

        {loading ? (
          <p className="text-[#6B665C]">Loading briefs…</p>
        ) : briefs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E3DFD6] bg-white p-12 text-center">
            <p className="text-[#6B665C]">No briefs yet. Create your first brief to get started.</p>
            <div className="mt-4">
              <Button onClick={() => navigate("/")}>Create New Brief</Button>
            </div>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {briefs.map((b) => (
              <li key={b.id} className="rounded-lg border border-[#E3DFD6] bg-white p-5 flex flex-col gap-3">
                <div className="flex-1">
                  <h3 className="font-heading text-lg font-medium text-[#1C1C1C] line-clamp-2">{b.project_title || "Untitled brief"}</h3>
                  <p className="mt-1 text-sm text-[#6B665C] line-clamp-3">{b.summary}</p>
                  <p className="mt-2 text-xs text-[#6B665C]/80">{new Date(b.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => navigate(`/brief/${b.id}`)}>Open</Button>
                  <button onClick={() => handleDuplicate(b.id)} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C] hover:border-[#7A8B6F] transition-colors">
                    Duplicate
                  </button>
                  <button onClick={() => setConfirmId(b.id)} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#A2544A] hover:border-[#A2544A] transition-colors">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmId && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="bg-white rounded-lg border border-[#E3DFD6] p-6 max-w-sm w-full mx-4 shadow-lg">
            <h2 id="confirm-title" className="font-heading text-lg font-medium text-[#1C1C1C]">Delete brief?</h2>
            <p className="mt-2 text-sm text-[#6B665C]">This action cannot be undone.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirmId(null)} className="rounded-md border border-[#E3DFD6] bg-white px-3 py-1.5 text-sm text-[#6B665C] hover:text-[#1C1C1C]">
                Cancel
              </button>
              <button onClick={() => handleDelete(confirmId)} className="rounded-md bg-[#A2544A] px-3 py-1.5 text-sm text-white hover:bg-[#8B3F37]">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="border-t border-[#E3DFD6] py-6 text-center text-xs text-[#6B665C]">
        BriefReady · Evidence-backed briefs
      </footer>
    </main>
  );
}