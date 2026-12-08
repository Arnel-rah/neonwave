import React, { useState, useEffect } from "react";
import { Shuffle, Repeat, Clock } from "lucide-react";

interface HeaderProps {
  isOnline?: boolean;
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isOnline = true,
  shuffle,
  repeatMode,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const [time, setTime] = useState<string>("");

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

  return (
    <header className="w-full bg-[#090514] border-b-2 border-[#00f0ff] shadow-[0_2px_15px_rgba(0,240,255,0.25)] px-6 py-3 flex items-center justify-between font-mono select-none">
      {/* Bloc Gauche : Logo Égaliseur + Titre */}
      <div className="flex items-center gap-4">
        {/* Icône Égaliseur Pixelisée en dégradé Cyan -> Magenta */}
        <svg
          width="42"
          height="32"
          viewBox="0 0 42 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_0_8px_rgba(168,85,247,0.6)]"
        >
          <defs>
            <linearGradient id="neonEqualizer" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00f0ff" />
              <stop offset="100%" stopColor="#ff00aa" />
            </linearGradient>
          </defs>
          {/* 7 colonnes de barres segmentées */}
          {[
            { x: 0, bars: 2 },
            { x: 6, bars: 3 },
            { x: 12, bars: 5 },
            { x: 18, bars: 7 },
            { x: 24, bars: 4 },
            { x: 30, bars: 6 },
            { x: 36, bars: 2 },
          ].map((col, colIdx) =>
            Array.from({ length: col.bars }).map((_, barIdx) => (
              <rect
                key={`${colIdx}-${barIdx}`}
                x={col.x}
                y={28 - barIdx * 4.5}
                width="4.5"
                height="2.8"
                rx="0.5"
                fill="url(#neonEqualizer)"
              />
            ))
          )}
        </svg>

        {/* Titre & Sous-titre */}
        <div className="flex flex-col">
          <h1 className="text-2xl md:text-3xl font-bold tracking-[0.18em] leading-none flex items-center">
            <span className="text-[#00f0ff] drop-shadow-[0_0_10px_rgba(0,240,255,0.8)]">
              NEON
            </span>
            <span className="text-[#ff00aa] drop-shadow-[0_0_10px_rgba(255,0,170,0.8)]">
              //WAVE
            </span>
          </h1>
          <span className="text-[11px] tracking-[0.22em] text-cyan-200/80 mt-1">
            TERMINAL AUDIO PLAYER • v1.0
          </span>
        </div>
      </div>

      {/* Bloc Droit : Statut, Contrôles & Horloge */}
      <div className="flex items-center text-xs md:text-sm tracking-widest">
        {/* Séparateur vertical */}
        <div className="h-7 w-[1px] bg-[#00f0ff]/60 mx-5 hidden sm:block" />

        {/* Statut Système */}
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isOnline
                ? "bg-[#00ff66] shadow-[0_0_8px_#00ff66] animate-pulse"
                : "bg-red-500 shadow-[0_0_8px_#ef4444]"
            }`}
          />
          <span className="text-[#00ff66] font-semibold">
            {isOnline ? "SYSTEM ONLINE" : "SYSTEM OFFLINE"}
          </span>
        </div>

        {/* Séparateur vertical */}
        <div className="h-7 w-[1px] bg-[#00f0ff]/60 mx-5 hidden md:block" />

        {/* Bouton Shuffle */}
        <button
          onClick={onToggleShuffle}
          className={`hidden md:flex items-center gap-2 transition-all cursor-pointer hover:brightness-125 ${
            shuffle
              ? "text-[#00f0ff] drop-shadow-[0_0_6px_rgba(0,240,255,0.7)]"
              : "text-cyan-100/75"
          }`}
        >
          <Shuffle className="w-4 h-4 text-[#00f0ff]" />
          <span>SHUFFLE: {shuffle ? "ON" : "OFF"}</span>
        </button>

        {/* Séparateur vertical */}
        <div className="h-7 w-[1px] bg-[#00f0ff]/60 mx-5 hidden lg:block" />

        {/* Bouton Repeat */}
        <button
          onClick={onCycleRepeat}
          className={`hidden lg:flex items-center gap-2 transition-all cursor-pointer hover:brightness-125 ${
            repeatMode !== "OFF"
              ? "text-[#ff00aa] drop-shadow-[0_0_6px_rgba(255,0,170,0.7)]"
              : "text-fuchsia-200/70"
          }`}
        >
          <Repeat className="w-4 h-4 text-[#ff00aa]" />
          <span>REPEAT: {repeatMode}</span>
        </button>

        {/* Séparateur vertical */}
        <div className="h-7 w-[1px] bg-[#00f0ff]/60 mx-5" />

        {/* Horloge */}
        <div className="flex items-center gap-2 text-cyan-100 font-semibold">
          <Clock className="w-4 h-4 text-[#00f0ff]" />
          <span>{time || "23:48"}</span>
        </div>
      </div>
    </header>
  );
};