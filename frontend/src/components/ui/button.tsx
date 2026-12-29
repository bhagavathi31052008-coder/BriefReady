import { forwardRef, type ButtonHTMLAttributes } from "react";
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>((props, ref) => (
  <button ref={ref} {...props} className={`inline-flex items-center justify-center rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50 ${props.className ?? ""}`} />
));
Button.displayName = "Button";
export default Button;
