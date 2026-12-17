import { useState } from "react";

import { useAuth } from "../auth/AuthContext";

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
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={isPublic}
        disabled={busy}
        onClick={() => void handleClick()}
        className="flex cursor-pointer items-center gap-2 rounded-full bg-[#1c192b] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#26223b] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${
            isPublic ? "bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" : "bg-slate-500"
          }`}
        />
        {isPublic ? "Public profile" : "Private profile"}
      </button>
      {failed && (
        <p role="alert" className="text-xs text-red-400">
          Could not update. Try again.
        </p>
      )}
    </div>
  );
}
