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
      className={`focus-visible:outline-accent inline-flex cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
        active ? "text-accent" : "text-ink-2 hover:text-ink"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
