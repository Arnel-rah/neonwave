import { motion, useReducedMotion } from "framer-motion";

interface PlayingBarsProps {
  className?: string;
}

const BAR_CLASSES = [
  "bg-accent shadow-[0_0_6px_rgba(0,240,255,0.8)]",
  "bg-magenta shadow-[0_0_6px_rgba(255,43,214,0.8)]",
  "bg-accent shadow-[0_0_6px_rgba(0,240,255,0.8)]",
];

export function PlayingBars({ className = "" }: PlayingBarsProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <span className={`inline-flex h-4 items-end gap-0.5 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className={`w-0.5 rounded-none ${BAR_CLASSES[index]}`}
          style={{ height: "100%", originY: 1 }}
          animate={shouldReduceMotion ? { scaleY: 0.7 } : { scaleY: [0.35, 1, 0.5, 0.9, 0.35] }}
          transition={{
            duration: 0.9,
            repeat: shouldReduceMotion ? 0 : Infinity,
            ease: "easeInOut",
            delay: index * 0.15,
          }}
        />
      ))}
    </span>
  );
}
