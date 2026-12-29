import { useEffect, useRef } from "react";

type Highlight = { start: number; end: number; active?: boolean };

function mergeIntervals(intervals: Highlight[]): Highlight[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Highlight[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    if (sorted[i].start <= last.end) {
      last.end = Math.max(last.end, sorted[i].end);
      last.active = last.active || sorted[i].active;
    } else {
      merged.push({ ...sorted[i] });
    }
  }
  return merged;
}

export function SourceViewer({ source, highlights, activeStart, activeEnd }: {
  source: string;
  highlights: Highlight[];
  activeStart?: number | null;
  activeEnd?: number | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLElement>(null);

  // Build merged intervals with active flag
  const merged = mergeIntervals(
    highlights.map((h) => ({
      ...h,
      active: activeStart != null && activeEnd != null && h.start === activeStart && h.end === activeEnd,
    }))
  );

  // Render segments
  const segments: Array<{ text: string; highlighted: boolean; active: boolean }> = [];
  let cursor = 0;
  for (const h of merged) {
    if (h.start > cursor) {
      segments.push({ text: source.slice(cursor, h.start), highlighted: false, active: false });
    }
    segments.push({ text: source.slice(h.start, h.end), highlighted: true, active: !!h.active });
    cursor = h.end;
  }
  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), highlighted: false, active: false });
  }

  useEffect(() => {
    if (activeRef.current && typeof activeRef.current.scrollIntoView === "function") {
      activeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeStart, activeEnd]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Original client request"
      aria-live="polite"
      className="mt-2 whitespace-pre-wrap rounded-md bg-white p-4 border border-neutral-200 text-sm leading-relaxed"
    >
      {segments.map((seg, i) =>
        seg.highlighted ? (
          <mark
            key={i}
            ref={seg.active ? activeRef : undefined}
            className={`rounded px-0.5 ${seg.active ? "bg-yellow-300 text-neutral-900 ring-2 ring-yellow-500" : "bg-yellow-100 text-neutral-900"}`}
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </div>
  );
}
export default SourceViewer;
