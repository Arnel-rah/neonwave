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
      className={`inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80] ${
        active ? "text-[#4ade80]" : "text-neutral-400 hover:text-white"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};