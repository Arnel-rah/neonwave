import type { ButtonHTMLAttributes, FC, ReactNode } from "react";

type ButtonVariant = "primary" | "ghost" | "surface";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-white font-semibold hover:bg-accent-hover active:bg-accent-hover focus-visible:outline-accent",
  ghost:
    "border border-transparent bg-transparent text-muted hover:text-ink focus-visible:outline-accent",
  surface:
    "border border-transparent bg-subtle text-ink font-semibold hover:bg-subtle-hover focus-visible:outline-accent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3.5 text-xs rounded-lg",
  md: "min-h-10 px-5 text-sm rounded-lg",
};

export const Button: FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}) => {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
