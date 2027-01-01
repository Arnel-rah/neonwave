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
    "border border-transparent bg-transparent text-accent hover:text-magenta active:text-magenta focus-visible:outline-accent",
  ghost:
    "border border-transparent bg-transparent text-muted hover:text-magenta focus-visible:outline-accent",
  surface:
    "border border-transparent bg-transparent text-ink-2 hover:text-magenta focus-visible:outline-accent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 text-sm",
  md: "min-h-10 px-5 text-sm",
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
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-sans font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
