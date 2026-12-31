import { forwardRef, type TextareaHTMLAttributes } from "react";
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>((props, ref) => (
  <textarea
    ref={ref}
    {...props}
    className={`w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2.5 text-sm text-[#1C1C1C] placeholder:text-[#6B665C]/70 focus:outline-none focus:ring-2 focus:ring-[#7A8B6F]/40 ${props.className ?? ""}`}
  />
));
Textarea.displayName = "Textarea";
export default Textarea;