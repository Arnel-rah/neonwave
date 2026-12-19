import { useEffect, useMemo, useRef, useState } from "react";

interface AudioGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
}

const AUDIO_GRAPHS = new WeakMap<HTMLAudioElement, AudioGraph>();

function getOrCreateGraph(audio: HTMLAudioElement): AudioGraph | null {
  const existing = AUDIO_GRAPHS.get(audio);
  if (existing) return existing;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;

    const source = ctx.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(ctx.destination);

    const buffer = new ArrayBuffer(analyser.frequencyBinCount);
    const data = new Uint8Array(buffer);
    const graph = { ctx, analyser, data };
    AUDIO_GRAPHS.set(audio, graph);
    return graph;
  } catch {
    return null;
  }
}

export function buildFallbackBars(barCount: number, seedKey = "auralis"): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return Array.from({ length: barCount }, (_, idx) => {
    const wave = Math.sin(idx * 0.42 + (hash % 17) * 0.15) * 0.5 + 0.5;
    const envelope = Math.sin((idx / Math.max(1, barCount - 1)) * Math.PI);
    const value = Math.round((20 + wave * 58) * (0.45 + 0.55 * envelope));
    return Math.max(14, Math.min(96, value));
  });
}

interface UseWaveformOptions {
  audioElement: HTMLAudioElement | null;
  isPlaying: boolean;
  barCount?: number;
  seedKey?: string;
}

export function useWaveform({
  audioElement,
  isPlaying,
  barCount = 36,
  seedKey = "auralis",
}: UseWaveformOptions): { bars: number[]; isLive: boolean } {
  const fallbackBars = useMemo(() => buildFallbackBars(barCount, seedKey), [barCount, seedKey]);
  const [liveBars, setLiveBars] = useState<number[] | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!audioElement || !isPlaying) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const graph = getOrCreateGraph(audioElement);
    if (!graph) return;

    if (graph.ctx.state === "suspended") {
      void graph.ctx.resume().catch(() => {});
    }

    const tick = () => {
      graph.analyser.getByteFrequencyData(graph.data);
      const step = Math.max(1, Math.floor(graph.data.length / barCount));
      let hasSignal = false;

      const nextBars = Array.from({ length: barCount }, (_, i) => {
        const start = i * step;
        const end = Math.min(graph.data.length, start + step);
        let sum = 0;
        for (let j = start; j < end; j += 1) {
          sum += graph.data[j];
        }
        const avg = sum / Math.max(1, end - start);
        if (avg > 4) hasSignal = true;
        const normalized = Math.round((avg / 255) * 96);
        return Math.max(14, Math.min(98, normalized));
      });

      setLiveBars(hasSignal ? nextBars : null);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [audioElement, barCount, isPlaying]);

  if (isPlaying && liveBars && liveBars.length === barCount) {
    return { bars: liveBars, isLive: true };
  }

  return { bars: fallbackBars, isLive: false };
}
