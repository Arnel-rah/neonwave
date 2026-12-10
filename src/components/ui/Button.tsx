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
    "border border-[#99f6e4]/70 bg-linear-to-br from-[#5eead4] to-[#2dd4bf] text-[#081c1a] font-semibold shadow-[0_7px_22px_rgba(45,212,191,0.22),inset_0_1px_rgba(255,255,255,0.35)] hover:-translate-y-px hover:brightness-[1.03] hover:shadow-[0_9px_24px_rgba(45,212,191,0.28),inset_0_1px_rgba(255,255,255,0.4)] active:translate-y-0 active:brightness-[0.98] focus-visible:outline-[#99f6e4]",
  ghost:
    "border border-transparent bg-transparent text-slate-400 hover:text-slate-200 focus-visible:outline-[#5eead4]",
  surface:
    "border border-transparent bg-[#22222c] text-slate-100 hover:bg-[#2a2a36] focus-visible:outline-[#5eead4]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3.5 text-xs rounded-lg",
  md: "min-h-10 px-6 text-[13px] rounded-full",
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
      className={`inline-flex shrink-0 items-center justify-center transition-[transform,box-shadow,filter,colors] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[3px] cursor-pointer disabled:opacity-50 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};