import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Clock3, Laptop } from "lucide-react";
import { gesture } from "../lib/useDetentSheet";
import { springSlide } from "../lib/companionMotion";
import { reducedMotion } from "../lib/usePhone";

/** A role card that can be swiped (phone companion, 26 October 2026). Right applies on web,
 *  left keeps it for later. Only a clearly sideways drag counts; vertical scrolling, short drags
 *  and cancelled drags change nothing, and a swipe never opens the card. Every swipe has a button
 *  and a key that do the same. */
export default function SwipeRow({
  children,
  onRight,
  onLeft,
  rightLabel,
  leftLabel = "Later",
  rightArmed,
  leftArmed,
  onArm,
  className = "",
  style,
}: {
  children: ReactNode;
  onRight?: () => void;
  onLeft?: () => void;
  rightLabel: string;
  leftLabel?: string;
  /** What the label says once the drag has crossed the threshold. */
  rightArmed?: string;
  leftArmed?: string;
  /** The drag crossed the threshold: release now commits. */
  onArm?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const row = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const motion = useRef<Animation | null>(null);
  const drag = useRef<null | {
    id: number;
    x0: number;
    y0: number;
    x: number;
    swiping: boolean;
    armed: "right" | "left" | null;
    samples: { t: number; x: number }[];
  }>(null);
  const suppressClick = useRef(false);
  const enabled = !!(onRight || onLeft);

  const threshold = () => Math.min(116, (card.current?.offsetWidth ?? 320) * 0.3);
  const place = (x: number) => {
    if (!card.current || !row.current) return;
    card.current.style.transform = x ? `translate3d(${x.toFixed(1)}px, 0, 0)` : "";
    row.current.style.setProperty("--swipe", String(Math.min(1.3, Math.abs(x) / threshold())));
    // The card leans a little into the swipe (the CSS rotate property, so the spring keeps its transform).
    row.current.style.setProperty("--tilt", (Math.max(-1.3, Math.min(1.3, x / threshold())) * 1.1).toFixed(2));
    row.current.dataset.side = x > 0 ? "right" : x < 0 ? "left" : "";
  };
  const slide = (from: number, to: number, velocity: number, done?: () => void) => {
    motion.current?.cancel();
    row.current?.style.setProperty("--tilt", "0");
    if (!card.current || reducedMotion()) {
      place(to);
      done?.();
      return;
    }
    const { frames, duration } = springSlide(from, to, velocity, { stiffness: 520, damping: 0.78 });
    card.current.style.transform = "";
    const animation = card.current.animate(frames, { duration, fill: "forwards" });
    motion.current = animation;
    animation.onfinish = () => {
      if (motion.current !== animation) return;
      place(to);
      animation.cancel();
      motion.current = null;
      done?.();
    };
  };

  function down(e: PointerEvent<HTMLDivElement>) {
    if (!enabled || e.button > 0 || drag.current) return;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, swiping: false, armed: null, samples: [] };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0,
      dy = e.clientY - d.y0;
    if (!d.swiping) {
      if (gesture.owner === "sheet") {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        d.swiping = true;
        d.x0 = e.clientX - Math.sign(dx) * 4;
        gesture.owner = "swipe";
        motion.current?.cancel();
        motion.current = null;
        row.current?.setAttribute("data-swiping", "");
        try {
          card.current?.setPointerCapture(e.pointerId);
        } catch {
          /* The pointer may already be gone. */
        }
      } else if (Math.abs(dy) > 10) {
        drag.current = null;
        return;
      } else return;
    }
    let x = e.clientX - d.x0;
    if ((x > 0 && !onRight) || (x < 0 && !onLeft)) x *= 0.18;
    const limit = (card.current?.offsetWidth ?? 320) * 0.5;
    if (Math.abs(x) > limit) x = Math.sign(x) * (limit + (Math.abs(x) - limit) * 0.25);
    d.x = x;
    place(x);
    d.samples.push({ t: e.timeStamp, x });
    if (d.samples.length > 6) d.samples.shift();
    const armed =
      Math.abs(x) >= threshold() ? (x > 0 && onRight ? "right" : x < 0 && onLeft ? "left" : null) : null;
    if (armed !== d.armed) {
      d.armed = armed;
      if (row.current) row.current.dataset.armed = armed ?? "";
      if (armed) onArm?.();
    }
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.swiping) return;
    if (gesture.owner === "swipe") gesture.owner = null;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 350);
    row.current?.removeAttribute("data-swiping");
    if (row.current) row.current.dataset.armed = "";
    const first = d.samples.find((s) => e.timeStamp - s.t < 90) ?? d.samples[0];
    const velocity = first && e.timeStamp > first.t ? ((d.x - first.x) / (e.timeStamp - first.t)) * 1000 : 0;
    const commit = e.type === "pointerup" ? d.armed : null;
    if (!commit) {
      slide(d.x, 0, velocity);
      return;
    }
    const width = card.current?.offsetWidth ?? 320;
    const action = commit === "right" ? onRight : onLeft;
    // Commit: carry on a little in the swipe's direction, act, then settle back into the list.
    slide(d.x, Math.sign(d.x) * width * 0.42, velocity, () => {
      action?.();
      slide(Math.sign(d.x) * width * 0.42, 0, 0);
    });
  }

  return (
    <div ref={row} className={`swipe-row ${className}`} style={style} data-enabled={enabled || undefined}>
      {enabled && (
        <>
          <div className="swipe-under swipe-under-right" aria-hidden="true">
            <span>
              <i>
                <Laptop size={17} />
              </i>
              <b className="swipe-label">{rightLabel}</b>
              <b className="swipe-label-armed">{rightArmed ?? rightLabel}</b>
            </span>
          </div>
          <div className="swipe-under swipe-under-left" aria-hidden="true">
            <span>
              <b className="swipe-label">{leftLabel}</b>
              <b className="swipe-label-armed">{leftArmed ?? leftLabel}</b>
              <i>
                <Clock3 size={17} />
              </i>
            </span>
          </div>
        </>
      )}
      <div
        ref={card}
        className="swipe-card"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
