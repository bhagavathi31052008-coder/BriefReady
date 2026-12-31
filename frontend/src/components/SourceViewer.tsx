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
      className="mt-2 whitespace-pre-wrap rounded-md bg-[#F7F5F0] p-4 border border-[#E3DFD6] text-sm leading-relaxed text-[#1C1C1C]"
    >
      {segments.map((seg, i) =>
        seg.highlighted ? (
          <mark
            key={i}
            ref={seg.active ? activeRef : undefined}
            className={`rounded px-0.5 ${seg.active ? "bg-[#7A8B6F]/25 text-[#1C1C1C] ring-2 ring-[#7A8B6F]" : "bg-[#7A8B6F]/12 text-[#1C1C1C]"}`}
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
