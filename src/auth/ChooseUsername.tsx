import { useEffect, useState, type FormEvent } from "react";

import { ApiError, loginUrl } from "../lib/api";
import { useAuth } from "./AuthContext";

const USERNAME_RE = /^[a-z0-9_-]{3,30}$/;

export function ChooseUsername() {
  const { status, signup } = useAuth();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(false);

  const valid = USERNAME_RE.test(username);

  // Compte déjà connecté (ou inscription réussie) : retour au lecteur.
  useEffect(() => {
    if (status === "authenticated") window.location.replace("/");
  }, [status]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await signup(username);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setExpired(true);
      } else if (caught instanceof ApiError) {
        setError(caught.message);
      } else {
        setError("Impossible de joindre le serveur. Réessaie dans un instant.");
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="flex h-screen w-screen items-center justify-center bg-[#12101c] p-6 text-slate-100">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-2xl border border-white/10 bg-white/5 p-6"
      >
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">Choisis ton pseudo</h1>
          <p className="text-sm text-slate-400">
            Il apparaîtra sur ton profil public. 3 à 30 caractères : minuscules, chiffres, « _ » et
            « - ».
          </p>
        </header>

        <div className="space-y-2">
          <label htmlFor="username" className="text-sm font-medium">
            Pseudo
          </label>
          <input
            id="username"
            name="username"
            value={username}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            aria-invalid={username.length > 0 && !valid}
            className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-white/40"
          />
          {username.length > 0 && !valid && (
            <p className="text-xs text-amber-300">Format invalide.</p>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        {expired ? (
          <div role="alert" className="space-y-3 text-sm">
            <p className="text-amber-300">Ta session d'inscription a expiré.</p>
            <a
              href={loginUrl}
              className="block w-full rounded-lg bg-white/10 px-3 py-2 text-center font-medium transition hover:bg-white/20"
            >
              Se reconnecter avec GitHub
            </a>
          </div>
        ) : (
          <button
            type="submit"
            disabled={!valid || submitting}
            className="w-full rounded-lg bg-white/90 px-3 py-2 text-sm font-medium text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Création du compte…" : "Créer mon compte"}
          </button>
        )}
      </form>
    </main>
  );
}
