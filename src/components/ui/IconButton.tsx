import type { ButtonHTMLAttributes, FC, ReactNode } from "react";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: ReactNode;
}

export const IconButton: FC<IconButtonProps> = ({
  active = false,
  className = "",
  type = "button",
  children,
  ...props
}) => {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
        active ? "text-[#38bdf8]" : "text-slate-400 hover:text-slate-100"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
