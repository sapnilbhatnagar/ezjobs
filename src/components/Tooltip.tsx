import {
  cloneElement, useEffect, useId, useLayoutEffect, useRef, useState,
  type HTMLAttributes, type ReactElement,
} from "react";
import { createPortal } from "react-dom";

type Placement = "bottom" | "left";

export function tooltipPosition(
  anchor: Pick<DOMRect, "left" | "top" | "width" | "height">,
  { width, height }: Pick<DOMRect, "width" | "height">,
  placement: Placement,
  { innerWidth, innerHeight }: Pick<Window, "innerWidth" | "innerHeight">,
) {
  const gap = 8;
  const left = placement === "left" && anchor.left >= width + 2 * gap;
  const x = left ? anchor.left - width - gap : anchor.left + (anchor.width - width) / 2;
  const below = anchor.top + anchor.height + gap;
  const y = left ? anchor.top + (anchor.height - height) / 2
    : below + height + gap <= innerHeight ? below : anchor.top - height - gap;
  return {
    left: Math.max(gap, Math.min(x, innerWidth - width - gap)),
    top: Math.max(gap, Math.min(y, innerHeight - height - gap)),
  };
}

// Leave the button directly in its toolbar. A portal keeps the hint outside
// the clipping bounds of the map and independently scrolling side panels.
export default function Tooltip({ title, placement = "bottom", children }: {
  title: string;
  placement?: Placement;
  children: ReactElement<HTMLAttributes<HTMLElement>>;
}) {
  const id = useId();
  const tip = useRef<HTMLSpanElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const timer = useRef<number>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  const hide = () => { cancel(); setAnchor(null); };
  const delay = (target: HTMLElement | null, ms: number) => {
    cancel();
    timer.current = window.setTimeout(() => setAnchor(target), ms);
  };
  useEffect(() => cancel, []);
  useLayoutEffect(() => {
    const label = tip.current;
    if (!anchor || !label) return;
    const position = tooltipPosition(anchor.getBoundingClientRect(), label.getBoundingClientRect(), placement, window);
    label.style.left = position.left + "px";
    label.style.top = position.top + "px";

    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") hide(); };
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [anchor, placement, title]);

  const name = children.props["aria-label"] ?? title;
  return <>
    {cloneElement(children, {
      "aria-label": name,
      "aria-describedby": anchor && name !== title ? id : undefined,
      onMouseEnter: e => delay(e.currentTarget, 150),
      onMouseLeave: () => delay(null, 150),
      onFocus: e => { if (e.currentTarget.matches(":focus-visible")) delay(e.currentTarget, 100); },
      onBlur: hide,
      onMouseDown: hide,
      onTouchStart: e => delay(e.currentTarget, 700),
      onTouchEnd: () => delay(null, 1500),
      onTouchCancel: hide,
    })}
    {anchor && createPortal(
      <span ref={tip} id={id} role="tooltip" onMouseEnter={cancel} onMouseLeave={hide}
        style={{ position: "fixed", zIndex: 1500, width: "max-content", maxWidth: 240,
          padding: "6px 10px", background: "var(--folio-ink)", color: "white",
          borderRadius: 6, font: "500 12px/1.4 AdminSans, sans-serif" }}>
        {title}
      </span>, document.body,
    )}
  </>;
}
