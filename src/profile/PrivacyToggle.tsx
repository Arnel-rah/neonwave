import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";

import { useAuth } from "../auth/AuthContext";

const THUMB_SPRING = { type: "spring", stiffness: 420, damping: 28, mass: 0.8 } as const;
const TAP_SPRING = { type: "spring", stiffness: 500, damping: 26 } as const;

export function PrivacyToggle() {
  const { user, setPublic } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const isPublic = user?.is_public ?? true;
  if (!user) return null;

  async function handleClick() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await setPublic(!isPublic);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col items-end gap-1.5">
        <motion.button
          type="button"
          role="switch"
          aria-checked={isPublic}
          disabled={busy}
          onClick={() => void handleClick()}
          whileHover={busy ? undefined : { y: -1 }}
          whileTap={busy ? undefined : { scale: 0.96 }}
          transition={TAP_SPRING}
          className={`group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#12101c]/90 py-1.5 pr-3.5 pl-2 text-xs font-medium shadow-[inset_0_1px_rgba(255,255,255,0.06),0_8px_18px_-10px_rgba(7,6,14,0.9)] transition-colors duration-300 hover:bg-[#191627] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/75 disabled:cursor-not-allowed disabled:opacity-50 ${
            isPublic
              ? "text-slate-100 hover:shadow-[0_0_18px_rgba(56,189,248,0.18)]"
              : "text-slate-300 hover:shadow-[0_0_18px_rgba(232,121,249,0.16)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300 ease-out ${
              isPublic
                ? "bg-[#38bdf8]/25 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.55)]"
                : "bg-[#26223b] shadow-[inset_0_0_0_1px_rgba(232,121,249,0.35)]"
            }`}
          >
            <motion.span
              layout
              initial={false}
              animate={{ x: isPublic ? 16 : 0 }}
              whileTap={busy ? undefined : { scaleX: 1.18 }}
              transition={THUMB_SPRING}
              className={`h-4 w-4 rounded-full transition-colors duration-300 ${
                isPublic
                  ? "bg-[#38bdf8] shadow-[0_0_10px_#38bdf8]"
                  : "bg-[#e879f9]/90 shadow-[0_0_8px_rgba(232,121,249,0.45)]"
              }`}
            />
          </span>

          <span className="relative inline-flex h-4 items-center overflow-hidden tracking-tight">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={busy ? "updating" : isPublic ? "public" : "private"}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {busy ? "Updating…" : isPublic ? "Public profile" : "Private profile"}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.button>

        <AnimatePresence>
          {failed && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="rounded-lg bg-rose-500/10 px-2.5 py-1 font-mono text-[11px] text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
            >
              Could not update. Try again.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
