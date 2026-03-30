"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LIBRO_PIENSE } from "@/lib/libros/piense-hagase-rico";

export const AUDIO_LIBRO_COMPLETO_URL = "/audio/audiolibro_piense_rico.mp3";

const LS_AUDIO_COMPLETO_KEY = "piense-phr-audio-completo-v1";
export const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
export const SKIP_SEC = 15;

type StoredAudioCompleto = {
  position: number;
  duration: number;
  completed: boolean;
};

/** Muestra días, horas, minutos y segundos (p. ej. audiolargos). */
export function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0d 0h 0m 0s";
  const total = Math.floor(sec);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${d}d ${h}h ${m}m ${s}s`;
}

/**
 * Convierte texto a segundos. Ejemplos: "5400", "1h 30m 5s", "2d 1h", "1:30:45" (h:m:s), "45:30" (m:s).
 */
export function parseTiempoASegundos(raw: string): number | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;

  if (/^\d+$/.test(t)) {
    const n = parseInt(t, 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  const parts = t.split(":").map((p) => parseInt(p.trim(), 10));
  if (parts.length >= 2 && parts.every((n) => !Number.isNaN(n))) {
    if (parts.length === 4) {
      return parts[0] * 86400 + parts[1] * 3600 + parts[2] * 60 + parts[3];
    }
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }
  }

  let sec = 0;
  let matched = false;
  const dm = t.match(/(\d+)\s*d/);
  if (dm) {
    sec += parseInt(dm[1], 10) * 86400;
    matched = true;
  }
  const hm = t.match(/(\d+)\s*h/);
  if (hm) {
    sec += parseInt(hm[1], 10) * 3600;
    matched = true;
  }
  const mm = t.match(/(\d+)\s*m(?!s)/);
  if (mm) {
    sec += parseInt(mm[1], 10) * 60;
    matched = true;
  }
  const sm = t.match(/(\d+)\s*s/);
  if (sm) {
    sec += parseInt(sm[1], 10);
    matched = true;
  }
  return matched ? sec : null;
}

function readAudioCompleto(): StoredAudioCompleto | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_AUDIO_COMPLETO_KEY);
    if (!raw) return null;
    const e = JSON.parse(raw) as StoredAudioCompleto;
    if (e && typeof e.position === "number") {
      return {
        position: e.position,
        duration: typeof e.duration === "number" ? e.duration : 0,
        completed: !!e.completed,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeAudioCompleto(data: StoredAudioCompleto) {
  localStorage.setItem(LS_AUDIO_COMPLETO_KEY, JSON.stringify(data));
}

type AudioLibroContextValue = {
  audioLoadError: boolean;
  loadRequested: boolean;
  requestLoad: () => void;
  setAudiobookTabVisible: (visible: boolean) => void;
  stored: StoredAudioCompleto | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  setPlaybackRate: (r: number) => void;
  setVolume: (v: number) => void;
  seekToRatio: (ratio: number) => void;
  seekToSeconds: (seconds: number) => void;
  seekBySeconds: (delta: number) => void;
  togglePlayPause: () => void;
  playerPct: number;
  completed: boolean;
};

const AudioLibroContext = createContext<AudioLibroContextValue | null>(null);

export function useAudioLibro(): AudioLibroContextValue {
  const ctx = useContext(AudioLibroContext);
  if (!ctx) {
    throw new Error("useAudioLibro debe usarse dentro de AudioLibroProvider");
  }
  return ctx;
}

export function AudioLibroProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const enLibro = pathname.startsWith("/libro/");

  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  audioRef.current = audioEl;

  const progressRef = useRef<StoredAudioCompleto | null>(null);
  const lastPersistRef = useRef(0);

  const [loadRequested, setLoadRequested] = useState(false);
  const [audiobookTabVisible, setAudiobookTabVisible] = useState(false);
  const [audioLoadError, setAudioLoadError] = useState(false);
  const [stored, setStored] = useState<StoredAudioCompleto | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [volume, setVolumeState] = useState(1);

  const volumeRef = useRef(volume);
  const playbackRateRef = useRef(playbackRate);
  volumeRef.current = volume;
  playbackRateRef.current = playbackRate;

  const seekBySecondsRef = useRef<(d: number) => void>(() => {});
  const togglePlayPauseRef = useRef<() => void>(() => {});

  useEffect(() => {
    const p = readAudioCompleto();
    progressRef.current = p;
    setStored(p);
  }, []);

  const mergePersist = useCallback((patch: Partial<StoredAudioCompleto>) => {
    setStored((prev) => {
      const cur = prev ?? { position: 0, duration: 0, completed: false };
      const merged: StoredAudioCompleto = {
        position: patch.position ?? cur.position,
        duration: patch.duration ?? cur.duration,
        completed: patch.completed ?? cur.completed,
      };
      progressRef.current = merged;
      writeAudioCompleto(merged);
      return merged;
    });
  }, []);

  const requestLoad = useCallback(() => {
    setLoadRequested(true);
  }, []);

  /**
   * Enlaza src y listeners al nodo <audio> real. No depende de loadRequested:
   * si solo se activara tras efectos hijo→padre, el primer pase podía no
   * montar la pista y play() no sonaba. loadRequested sigue marcando “abrió audiolibro”.
   */
  useLayoutEffect(() => {
    if (audioLoadError || !audioEl) return;

    const audio = audioEl;

    const onError = () => setAudioLoadError(true);

    const onMeta = () => {
      const d = audio.duration || 0;
      const saved = progressRef.current?.position ?? 0;
      if (Number.isFinite(saved) && saved > 0.4 && d > 0 && saved < d - 0.5) {
        audio.currentTime = saved;
      }
      setDuration(d);
      setCurrentTime(audio.currentTime);
      mergePersist({ duration: d });
      audio.playbackRate = playbackRateRef.current;
      audio.volume = volumeRef.current;
    };

    const onTime = () => {
      const d = audio.duration || 0;
      const t = audio.currentTime;
      setCurrentTime(t);
      setDuration(d);
      const completed =
        d > 0 && (t >= d - 0.35 || (d > 0 && t / d >= 0.997));
      const now = Date.now();
      const prevDone = progressRef.current?.completed === true;
      if (completed || now - lastPersistRef.current > 750 || prevDone) {
        lastPersistRef.current = now;
        mergePersist({
          position: t,
          duration: d,
          completed: completed || prevDone,
        });
      }
    };

    const onEnded = () => {
      setPlaying(false);
      const d = audio.duration || 0;
      mergePersist({ position: d, duration: d, completed: true });
      setCurrentTime(d);
    };

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    audio.src = AUDIO_LIBRO_COMPLETO_URL;
    audio.load();
    audio.addEventListener("error", onError);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.removeEventListener("error", onError);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, [audioEl, audioLoadError, mergePersist]);

  useEffect(() => {
    if (!audioEl) return;
    audioEl.volume = volume;
    audioEl.playbackRate = playbackRate;
  }, [audioEl, volume, playbackRate, audioLoadError]);

  const seekToRatio = useCallback(
    (ratio: number) => {
      const a = audioRef.current;
      if (!a || audioLoadError) return;
      const d = a.duration || duration;
      if (!d) return;
      const t = Math.min(d, Math.max(0, ratio * d));
      a.currentTime = t;
      setCurrentTime(t);
      mergePersist({ position: t, duration: d });
    },
    [audioLoadError, duration, mergePersist]
  );

  const seekToSeconds = useCallback(
    (seconds: number) => {
      const a = audioRef.current;
      if (!a || audioLoadError) return;
      const d = a.duration || duration;
      if (!d) return;
      const t = Math.min(d, Math.max(0, seconds));
      a.currentTime = t;
      setCurrentTime(t);
      mergePersist({ position: t, duration: d });
    },
    [audioLoadError, duration, mergePersist]
  );

  const seekBySeconds = useCallback(
    (delta: number) => {
      const a = audioRef.current;
      if (!a || audioLoadError) return;
      const d = a.duration || duration;
      if (!d) return;
      const t = Math.min(d, Math.max(0, a.currentTime + delta));
      a.currentTime = t;
      setCurrentTime(t);
      mergePersist({ position: t, duration: d });
    },
    [audioLoadError, duration, mergePersist]
  );

  const togglePlayPause = useCallback(() => {
    const a = audioRef.current;
    if (!a || audioLoadError) return;
    if (playing) {
      void a.pause();
    } else {
      void a.play().catch(() => {});
    }
  }, [audioLoadError, playing]);

  seekBySecondsRef.current = seekBySeconds;
  togglePlayPauseRef.current = togglePlayPause;

  const setPlaybackRate = useCallback((r: number) => {
    setPlaybackRateState(r);
  }, []);

  const setVolume = useCallback((v: number) => {
    setVolumeState(v);
  }, []);

  const playerPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const completed = stored?.completed === true;

  useEffect(() => {
    if (!("mediaSession" in navigator) || audioLoadError || !audioEl) return;

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: LIBRO_PIENSE.titulo,
        artist: LIBRO_PIENSE.autor,
        album: "Audiolibro",
      });
    } catch {
      /* ignore */
    }

    const skip = SKIP_SEC;
    try {
      navigator.mediaSession.setActionHandler("play", () => {
        togglePlayPauseRef.current();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        const a = audioRef.current;
        void a?.pause();
      });
      navigator.mediaSession.setActionHandler("seekbackward", () => {
        seekBySecondsRef.current(-skip);
      });
      navigator.mediaSession.setActionHandler("seekforward", () => {
        seekBySecondsRef.current(skip);
      });
    } catch {
      /* ignore */
    }

    return () => {
      try {
        navigator.mediaSession.setActionHandler("play", null);
        navigator.mediaSession.setActionHandler("pause", null);
        navigator.mediaSession.setActionHandler("seekbackward", null);
        navigator.mediaSession.setActionHandler("seekforward", null);
      } catch {
        /* ignore */
      }
    };
  }, [audioLoadError, audioEl]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch {
      /* ignore */
    }
  }, [playing]);

  /** Fuera del libro no mostramos la barra ni dejamos el audio audible (p. ej. portada / acceso). */
  useEffect(() => {
    const a = audioRef.current;
    if (!a || enLibro) return;
    void a.pause();
  }, [enLibro]);

  const showMini =
    enLibro &&
    loadRequested &&
    !audioLoadError &&
    !audiobookTabVisible;

  const value = useMemo(
    () =>
      ({
        audioLoadError,
        loadRequested,
        requestLoad,
        setAudiobookTabVisible,
        stored,
        playing,
        currentTime,
        duration,
        playbackRate,
        volume,
        setPlaybackRate,
        setVolume,
        seekToRatio,
        seekToSeconds,
        seekBySeconds,
        togglePlayPause,
        playerPct,
        completed,
      }) satisfies AudioLibroContextValue,
    [
      audioLoadError,
      loadRequested,
      requestLoad,
      setAudiobookTabVisible,
      stored,
      playing,
      currentTime,
      duration,
      playbackRate,
      volume,
      setPlaybackRate,
      setVolume,
      seekToRatio,
      seekToSeconds,
      seekBySeconds,
      togglePlayPause,
      playerPct,
      completed,
    ]
  );

  return (
    <AudioLibroContext.Provider value={value}>
      <audio
        ref={setAudioEl}
        preload="metadata"
        playsInline
        className="hidden"
      />
      {children}
      {showMini && (
        <div className="font-libro-ui fixed bottom-0 left-0 right-0 z-50 border-t border-amber-900/35 bg-gradient-to-r from-[#0a0a0a] via-[#111] to-[#0d0d0d] px-3 py-3 text-white shadow-[0_-12px_40px_rgba(0,0,0,0.65)] sm:px-5">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-libro-display text-sm font-semibold text-white/95">
                {LIBRO_PIENSE.titulo}
              </p>
              <p className="truncate font-mono text-[11px] text-white/55">
                {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
              </p>
            </div>
            <button
              type="button"
              aria-label={playing ? "Pausar" : "Reproducir"}
              onClick={() => togglePlayPause()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#e8c547] to-[#a67c00] text-lg text-[#1a1408] shadow-lg shadow-amber-900/30 ring-1 ring-amber-400/35"
            >
              {playing ? "⏸" : "▶"}
            </button>
            <Link
              href={`/libro/${LIBRO_PIENSE.slug}`}
              className="shrink-0 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white/90 transition hover:bg-white/15"
            >
              Audiolibro
            </Link>
          </div>
        </div>
      )}
    </AudioLibroContext.Provider>
  );
}
