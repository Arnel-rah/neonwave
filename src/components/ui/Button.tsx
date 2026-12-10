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
    "border border-[#f5d0fe]/65 bg-linear-to-br from-[#e879f9] via-[#d946ef] to-[#a21caf] text-white font-semibold shadow-[0_7px_22px_rgba(217,70,239,0.28),inset_0_1px_rgba(255,255,255,0.32)] hover:-translate-y-px hover:brightness-[1.04] hover:shadow-[0_9px_26px_rgba(217,70,239,0.36),inset_0_1px_rgba(255,255,255,0.4)] active:translate-y-0 active:brightness-[0.97] focus-visible:outline-[#f5d0fe]",
  ghost:
    "border border-transparent bg-transparent text-slate-400 hover:text-[#38bdf8] focus-visible:outline-[#38bdf8]",
  surface:
    "border border-transparent bg-[#1c192b] text-slate-100 hover:bg-[#26223b] hover:text-[#38bdf8] focus-visible:outline-[#38bdf8]",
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