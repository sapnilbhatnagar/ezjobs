import { useCallback, useEffect, useRef, useState } from "react";

// Short, quiet, gesture-triggered feedback. No media downloads or background playback.
export function useInteractionSound() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem("ezjobs.sound") !== "off";
    } catch {
      return true;
    }
  });
  const context = useRef<AudioContext | null>(null);
  const lastPlayed = useRef(0);
  useEffect(
    () => () => {
      void context.current?.close().catch(() => {});
      context.current = null;
    },
    [],
  );
  const toggle = () =>
    setEnabled((value) => {
      try {
        localStorage.setItem("ezjobs.sound", value ? "off" : "on");
      } catch {
        /* Preference still works for this visit. */
      }
      return !value;
    });
  const play = useCallback(
    (kind: "company" | "save" = "company") => {
      if (
        !enabled ||
        !window.AudioContext ||
        document.hidden ||
        performance.now() - lastPlayed.current < 100
      )
        return;
      lastPlayed.current = performance.now();
      try {
        const audio = (context.current ??= new AudioContext());
        const sound = () => {
          if (audio.state !== "running") return;
          const now = audio.currentTime;
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(
            kind === "company" ? 620 : 790,
            now,
          );
          oscillator.frequency.exponentialRampToValueAtTime(
            kind === "company" ? 230 : 410,
            now + 0.065,
          );
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.035, now + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
          oscillator.connect(gain);
          gain.connect(audio.destination);
          oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
          };
          oscillator.start(now);
          oscillator.stop(now + 0.1);
        };
        if (audio.state === "suspended")
          void audio
            .resume()
            .then(sound)
            .catch(() => {});
        else sound();
      } catch {
        /* Audio support must never block a product action. */
      }
    },
    [enabled],
  );
  return { enabled, toggle, play };
}
