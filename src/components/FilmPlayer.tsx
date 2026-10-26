import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Pause, Play } from "lucide-react";
import "../film.css";

export interface FilmHandle {
  seek: (seconds: number) => void;
}
/** The EzJobs product film (19 October 2026). Muted autoplay loop with a visible pause control;
 * it pauses off-screen and does not autoplay under reduced motion, where the poster shows. */
const FilmPlayer = forwardRef<
  FilmHandle,
  { className?: string; label?: string; onTime?: (seconds: number) => void }
>(function FilmPlayer({ className = "", label = "EzJobs product film", onTime }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  useImperativeHandle(ref, () => ({
    seek(seconds) {
      const v = video.current;
      if (!v) return;
      v.currentTime = seconds;
      if (v.paused && !reduced) {
        userPaused.current = false;
        void v.play().catch(() => undefined);
      }
    },
  }));
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduced) userPaused.current = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !userPaused.current)
          void v.play().catch(() => undefined);
        else if (!entry.isIntersecting) v.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(v);
    return () => observer.disconnect();
  }, [reduced]);
  return (
    <figure className={`film ${className}`}>
      <video
        ref={video}
        muted
        loop
        playsInline
        preload={reduced ? "metadata" : "auto"}
        poster="/media/landing-flow-poster.jpg?v=mascot-restored-1"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => onTime?.(e.currentTarget.currentTime)}
      >
        <source src="/media/landing-flow.webm?v=mascot-restored-1" type="video/webm" />
        <source src="/media/landing-flow.mp4?v=mascot-restored-1" type="video/mp4" />
      </video>
      <button
        type="button"
        className="film-toggle"
        aria-label={playing ? "Pause the film" : "Play the film"}
        onClick={() => {
          const v = video.current;
          if (!v) return;
          if (v.paused) {
            userPaused.current = false;
            void v.play().catch(() => undefined);
          } else {
            userPaused.current = true;
            v.pause();
          }
        }}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
        <span>{playing ? "Pause" : "Play"}</span>
      </button>
    </figure>
  );
});
export default FilmPlayer;
