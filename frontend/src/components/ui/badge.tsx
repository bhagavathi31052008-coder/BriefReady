import { type HTMLAttributes } from "react";

type Variant = "confirmed" | "unclear" | "missing" | "neutral";

const styles: Record<Variant, string> = {
  confirmed: "bg-green-100 text-green-800 border-green-200",
  unclear: "bg-amber-100 text-amber-800 border-amber-200",
  missing: "bg-red-100 text-red-800 border-red-200",
  neutral: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

const icons: Record<Variant, string> = {
  confirmed: "✓",
  unclear: "?",
  missing: "✗",
  neutral: "•",
};

export function Badge({ variant = "neutral", className = "", children, ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: Variant }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[variant]} ${className}`}
      {...props}
    >
      <span aria-hidden="true">{icons[variant]}</span>
      {children}
    </span>
  );
}
export default Badge;
