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
    "border border-[#bbf7d0]/80 bg-linear-to-br from-[#4ade80] to-[#22c55e] text-[#07120b] font-semibold shadow-[0_7px_20px_rgba(34,197,94,0.24),inset_0_1px_rgba(255,255,255,0.28)] hover:-translate-y-px hover:brightness-[1.02] hover:shadow-[0_8px_21px_rgba(34,197,94,0.28),inset_0_1px_rgba(255,255,255,0.3)] active:translate-y-0 active:brightness-[0.98] focus-visible:outline-[#bbf7d0]",
  ghost:
    "border border-transparent bg-transparent text-neutral-400 hover:text-neutral-200 focus-visible:outline-[#4ade80]",
  surface:
    "border border-transparent bg-[#2a2a2a] text-white hover:bg-[#333333] focus-visible:outline-[#4ade80]",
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