import { forwardRef, type ButtonHTMLAttributes } from "react";
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>((props, ref) => (
  <button
    ref={ref}
    {...props}
    className={`inline-flex items-center justify-center rounded-md bg-[#1C1C1C] px-5 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors hover:bg-[#7A8B6F] disabled:opacity-50 disabled:hover:bg-[#1C1C1C] ${props.className ?? ""}`}
  />
));
Button.displayName = "Button";
export default Button;