import { forwardRef, type TextareaHTMLAttributes } from "react";
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>((props, ref) => (
  <textarea ref={ref} {...props} className={`w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400 ${props.className ?? ""}`} />
));
Textarea.displayName = "Textarea";
export default Textarea;
