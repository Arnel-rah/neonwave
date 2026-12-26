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
          whileTap={busy ? undefined : { scale: 0.98 }}
          transition={TAP_SPRING}
          className="group border-line bg-surface text-ink hover:bg-page focus-visible:ring-accent/50 inline-flex cursor-pointer items-center gap-2.5 rounded-full border py-1.5 pr-3.5 pl-2 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out ${
              isPublic ? "bg-accent" : "bg-line"
            }`}
          >
            <motion.span
              layout
              initial={false}
              animate={{ x: isPublic ? 16 : 0 }}
              transition={THUMB_SPRING}
              className="bg-surface h-4 w-4 rounded-full shadow-sm"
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
              className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-2.5 py-1 text-[11px]"
            >
              Could not update. Try again.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
