import { type HTMLAttributes } from "react";

type Variant = "confirmed" | "unclear" | "missing" | "neutral";

const styles: Record<Variant, string> = {
  confirmed: "bg-[#E6EBE3] text-[#5F6F57] border-[#7A8B6F]/30",
  unclear: "bg-[#F5F0E6] text-[#8B7A5F] border-[#B8A88A]/30",
  missing: "bg-[#F5E6E6] text-[#A2544A] border-[#A2544A]/30",
  neutral: "bg-[#F0EDE6] text-[#6B665C] border-[#E3DFD6]",
};

const icons: Record<Variant, string> = {
  confirmed: "✓",
  unclear: "?",
  missing: "×",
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