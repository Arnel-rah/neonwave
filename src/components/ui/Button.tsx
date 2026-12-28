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
    "cyber-cut bg-accent text-[#041116] font-mono font-bold uppercase tracking-[0.14em] shadow-[0_0_22px_rgba(0,240,255,0.3)] hover:bg-accent-hover active:bg-accent-hover focus-visible:outline-accent",
  ghost:
    "border border-transparent bg-transparent font-mono uppercase tracking-[0.12em] text-muted hover:text-accent focus-visible:outline-accent",
  surface:
    "border border-line bg-subtle/70 font-mono uppercase tracking-[0.12em] text-ink hover:border-magenta hover:text-magenta focus-visible:outline-accent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3.5 text-[13px]",
  md: "min-h-10 px-5 text-xs",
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
