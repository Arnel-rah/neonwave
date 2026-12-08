import React, { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Clock,
} from "lucide-react";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isOnline?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  isOnline = true,
  canGoBack = false,
  canGoForward = false,
  onGoBack,
  onGoForward,
}) => {
  const [time, setTime] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Mise à jour de l'horloge chaque minute (vérification toutes les secondes)
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, "0");
      const minutes = String(now.getMinutes()).padStart(2, "0");
      setTime(`${hours}:${minutes}`);
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Raccourci clavier Ctrl+K / Cmd+K pour focus la recherche
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header className="app-header h-16 w-full bg-[#090516]/95 backdrop-blur-md border-b border-[#00f0ff]/25 px-6 flex items-center justify-between gap-4 select-none z-20">
      {/* Gauche : Logo + Navigation Historique */}
      <div className="flex items-center gap-5 shrink-0">
        <div className="flex items-center gap-3">
          {/* Icône Égaliseur Néon */}
          <svg
            width="34"
            height="26"
            viewBox="0 0 42 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-[0_0_8px_rgba(0,240,255,0.45)]"
          >
            <defs>
              <linearGradient
                id="desktopNeonWave"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#00f0ff" />
                <stop offset="100%" stopColor="#ff00aa" />
              </linearGradient>
            </defs>
            {[
              { x: 0, bars: 2 },
              { x: 6, bars: 4 },
              { x: 12, bars: 6 },
              { x: 18, bars: 7 },
              { x: 24, bars: 5 },
              { x: 30, bars: 6 },
              { x: 36, bars: 3 },
            ].map((col, colIdx) =>
              Array.from({ length: col.bars }).map((_, barIdx) => (
                <rect
                  key={`${colIdx}-${barIdx}`}
                  x={col.x}
                  y={28 - barIdx * 4.5}
                  width="4.5"
                  height="2.8"
                  rx="0.6"
                  fill="url(#desktopNeonWave)"
                />
              ))
            )}
          </svg>

          <span className="text-xl font-extrabold tracking-[0.16em] flex items-center">
            <span className="text-[#00f0ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.6)]">
              NEON
            </span>
            <span className="text-[#ff00aa] drop-shadow-[0_0_8px_rgba(255,0,170,0.6)]">
              //WAVE
            </span>
          </span>
        </div>

        {/* Boutons Précédent / Suivant */}
        <div className="hidden md:flex items-center gap-1.5">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className="w-8 h-8 rounded-full bg-[#120b29] border border-white/10 flex items-center justify-center text-cyan-100/80 hover:text-[#00f0ff] hover:border-[#00f0ff]/40 disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
            title="Précédent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className="w-8 h-8 rounded-full bg-[#120b29] border border-white/10 flex items-center justify-center text-cyan-100/80 hover:text-[#00f0ff] hover:border-[#00f0ff]/40 disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
            title="Suivant"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Centre : Barre de recherche Desktop */}
      <div className="app-search flex-1 max-w-lg">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-cyan-200/50 absolute left-3.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un titre, artiste ou album..."
            className="w-full h-10 bg-[#120b29] border border-[#00f0ff]/25 focus:border-[#00f0ff] focus:shadow-[0_0_14px_rgba(0,240,255,0.25)] rounded-full pl-10 pr-20 text-xs sm:text-sm text-white placeholder:text-cyan-200/40 outline-none transition-all"
          />

          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 text-cyan-200/60 hover:text-[#ff00aa] transition-colors cursor-pointer"
              title="Effacer la recherche"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono text-cyan-200/50 bg-[#090516] border border-white/10 rounded-md absolute right-3 pointer-events-none">
              Ctrl K
            </kbd>
          )}
        </div>
      </div>

      {/* Droite : Statut & Horloge */}
      <div className="flex items-center gap-4 shrink-0 text-xs">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#00ff66]/10 border border-[#00ff66]/30">
          <span
            className={`w-2 h-2 rounded-full ${
              isOnline
                ? "bg-[#00ff66] shadow-[0_0_8px_#00ff66]"
                : "bg-rose-500 shadow-[0_0_8px_#f43f5e]"
            }`}
          />
          <span
            className={`font-semibold tracking-wider ${
              isOnline ? "text-[#00ff66]" : "text-rose-400"
            }`}
          >
            {isOnline ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-cyan-100/80 font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span>{time || "00:00"}</span>
        </div>
      </div>
    </header>
  );
};