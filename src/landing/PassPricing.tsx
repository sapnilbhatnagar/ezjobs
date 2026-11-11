import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useAccess } from "../lib/Access";
import { PRICING, perDay, savingVsMonthly, type PlanId } from "../lib/accessRules";
import { boardFor } from "../lib/cityBoard";
import { rolesBounds } from "../lib/geo/daylight";
import { lockSvg, logoTileHtml } from "../lib/geo/storyMap";
import { reducedMotion } from "../lib/daylightMotion";
import { cityNames, type LiveCity, type LiveGeo, type LivePlace } from "../lib/livePlaces";
import { AppLink } from "../lib/navigation";
import { useInteractionSound } from "../lib/useInteractionSound";
import { useInView } from "../components/LandingArt";
import { useTrackPassView } from "../lib/useAnalytics";

// Pricing on the landing page (4 November 2026). It shows what a pass opens before asking for
// anything: London's live companies as points on its street plan, 1 in 4 lit on Free, and every
// one lit with a pass, the light spreading out from the middle. Then Free beside one pass card
// whose length you choose; the price rolls to the new figure. Checkout is the product's own
// (Stripe, through useAccess). Prices, per-day costs and savings come from PRICING, so they are
// computed, never typed in by hand.
const FEELS: Record<PlanId, string> = {
  weekly: "about one coffee a week",
  monthly: "less than a lunch out",
  quarterly: "about £2.15 a week",
};
const PER: Record<PlanId, string> = { weekly: "per week", monthly: "per month", quarterly: "per 3 months" };
const LENGTH: Record<PlanId, string> = { weekly: "A week", monthly: "A month", quarterly: "Three months" };
const ORDER: PlanId[] = ["weekly", "monthly", "quarterly"];
const plan = (id: PlanId) => PRICING.find((p) => p.id === id)!;

/** A price whose digits roll to the new figure. Exact, and still, under reduced motion. */
function Odometer({ value }: { value: string }) {
  const chars = value.split("");
  const slots = 5;
  const padded = Array.from({ length: slots }, (_, i) => chars[chars.length - slots + i] ?? "");
  return (
    <span className="dlx-odo" aria-hidden="true">
      <span className="dlx-odo-sign">£</span>
      {padded.map((c, i) =>
        c === "." ? (
          <span key={i} className="dlx-odo-dot">
            .
          </span>
        ) : (
          <span key={i} className="dlx-odo-col" data-empty={c === "" || undefined} style={{ "--k": slots - i } as CSSProperties}>
            <span className="dlx-odo-reel" style={{ "--d": c === "" ? 0 : Number(c) } as CSSProperties}>
              {"0123456789".split("").map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ),
      )}
    </span>
  );
}

type Mode = "free" | "pass";
/** London's live companies on its street plan: lit if they are open to you. */
function PassLens({ city, shown, onShow, others, mode, onMode }: { city: LiveCity; shown: LiveCity[]; onShow: (id: string) => void; others: LiveGeo[]; mode: Mode; onMode: (m: Mode, by: "user" | "auto") => void }) {
  const board = useMemo(() => boardFor(city), [city.id, city.lat, city.lng]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLImageElement>(null);
  const state = useRef({ mode, changed: -1e9, levels: new Float32Array(0), from: new Float32Array(0) });
  const geo = useRef({ W: 0, H: 0, pts: [] as { x: number; y: number; r: number; open: boolean; delay: number }[] });
  const frame = useRef(0);
  const places = city.places;
  const counts = useMemo(() => {
    const all = new Set(places.map((p) => p.id)).size;
    const openN = new Set(places.filter((p) => !p.locked).map((p) => p.id)).size;
    return { all, open: openN };
  }, [places]);

  /** Paint the points; keeps painting while any of them is still changing. */
  const draw = useRef((now: number) => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!ctx) return;
    const { W, H, pts } = geo.current;
    const st = state.current;
    const elapsed = now - st.changed;
    let busy = false;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const target = st.mode === "pass" || p.open ? 1 : 0;
      const k = reducedMotion() ? 1 : Math.min(1, Math.max(0, (elapsed - p.delay) / 420));
      if (k < 1) busy = true;
      const from = st.from[i] ?? target;
      const level = from + (target - from) * (1 - (1 - k) ** 3);
      st.levels[i] = level;
      const pop = from !== target && k > 0 && k < 1 ? 1 + 0.9 * Math.sin(Math.PI * k) : 1;
      const r = p.r * (0.8 + 0.2 * level) * pop;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      if (level < 0.5) {
        ctx.fillStyle = `rgba(110, 111, 118, ${0.5 + 0.2 * level})`;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.55 + 0.45 * level;
        ctx.fillStyle = "#22d3ee";
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(14, 116, 144, 0.75)";
        ctx.stroke();
      }
    }
    if (busy) frame.current = requestAnimationFrame((t) => draw.current(t));
  });

  // Lay out the street plan, the points and the marks once per size.
  useEffect(() => {
    const host = box.current,
      cv = canvas.current,
      layer = marks.current,
      img = plan.current;
    if (!host || !cv || !layer || !img) return;
    const mx = (lng: number) => (lng + 180) / 360;
    const my = (lat: number) => {
      const s = Math.sin((lat * Math.PI) / 180);
      return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    };
    const bx0 = mx(board.west),
      bx1 = mx(board.east),
      by0 = my(board.north),
      by1 = my(board.south);
    function layout() {
      const rect = host!.getBoundingClientRect();
      const W = rect.width,
        H = rect.height;
      if (!W || !H) return;
      const wideLens = W > 760;
      // Cover the box with the plan, centred on where the roles are (right of the panel when wide).
      const scale = Math.max(W / board.width, H / board.height) * 1.08;
      const iw = board.width * scale,
        ih = board.height * scale;
      const [[w, s], [e, n]] = rolesBounds(places.length ? places : [{ lat: 51.51, lng: -0.12 }], 0.1);
      const fx = (mx((w + e) / 2) - bx0) / (bx1 - bx0),
        fy = (my((s + n) / 2) - by0) / (by1 - by0);
      const cx = W * (wideLens ? 0.64 : 0.5),
        cy = wideLens ? H / 2 : H * 0.62;
      const ox = Math.min(0, Math.max(W - iw, cx - fx * iw));
      const oy = Math.min(0, Math.max(H - ih, cy - fy * ih));
      img!.style.width = `${iw}px`;
      img!.style.height = `${ih}px`;
      img!.style.transform = `translate(${ox}px, ${oy}px)`;
      const toX = (lng: number) => ox + ((mx(lng) - bx0) / (bx1 - bx0)) * iw;
      const toY = (lat: number) => oy + ((my(lat) - by0) / (by1 - by0)) * ih;
      const far = Math.hypot(W, H) / 2;
      const delayAt = (x: number, y: number) => (Math.hypot(x - cx, y - cy) / far) * 760;
      const pts = places
        .map((p) => {
          const x = toX(p.lng),
            y = toY(p.lat);
          return { x, y, r: 2 + Math.min(3.4, Math.sqrt(p.roles) * 0.55), open: !p.locked, delay: delayAt(x, y) };
        })
        .filter((p) => p.x > -10 && p.y > -10 && p.x < W + 10 && p.y < H + 10);
      geo.current = { W, H, pts };
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv!.width = Math.round(W * dpr);
      cv!.height = Math.round(H * dpr);
      cv!.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      const st = state.current;
      st.levels = new Float32Array(pts.length).map((_, i) => (st.mode === "pass" || pts[i]!.open ? 1 : 0));
      st.from = st.levels.slice();
      st.changed = -1e9;
      // The biggest open companies carry their logos; the biggest locked ones carry a lock.
      const mark = (p: LivePlace, html: string, cls: string, i: number) => {
        const x = toX(p.lng),
          y = toY(p.lat);
        if (x < 40 || y < 30 || x > W - 30 || y > H - 30) return "";
        if (wideLens && x < 380 && y < 260) return "";
        return `<span class="${cls}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--delay:${delayAt(x, y).toFixed(0)}ms;--i:${i}">${html}</span>`;
      };
      const openTop = places.filter((p) => !p.locked).sort((a, b) => b.roles - a.roles);
      const lockedTop = places.filter((p) => p.locked).sort((a, b) => b.roles - a.roles);
      layer!.innerHTML =
        openTop
          .slice(0, 7)
          .map((p, i) => mark(p, logoTileHtml(p, 30), "dlx-lens-logo", i))
          .join("") +
        lockedTop
          .slice(0, 6)
          .map((p, i) => mark(p, lockSvg(14), "dlx-lens-lock", i))
          .join("");
      cancelAnimationFrame(frame.current);
      draw.current(performance.now());
    }
    const ro = new ResizeObserver(layout);
    ro.observe(host);
    layout();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [places, board]);

  // A change of mode spreads the light out from the middle (or gathers it back in).
  useEffect(() => {
    const st = state.current;
    if (st.mode === mode) return;
    st.from = st.levels.slice();
    st.mode = mode;
    st.changed = performance.now();
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame((t) => draw.current(t));
  }, [mode]);

  // The first time the lens is well on screen, the light spreads once on its own.
  useEffect(() => {
    const host = box.current;
    if (!host || reducedMotion() || !city.live) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([en]) => {
        if (!en?.isIntersecting) return;
        io.disconnect();
        timer = window.setTimeout(() => onMode("pass", "auto"), 1100);
      },
      { threshold: 0.6 },
    );
    io.observe(host);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.live]);

  const choose = (m: Mode) => onMode(m, "user");
  const onKey = (e: KeyboardEvent) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      const next = mode === "free" ? "pass" : "free";
      choose(next);
      (e.currentTarget.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus();
    }
  };
  return (
    <figure className="dlx-lens" data-mode={mode}>
      <div className="dlx-lens-map" ref={box} aria-hidden="true">
        {/* A city without a drawn plan shows its companies as points on a plain board. */}
        <img ref={plan} src={board.plan ?? "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="} alt="" decoding="async" loading="lazy" />
        <canvas ref={canvas} />
        <div className="dlx-lens-marks" ref={marks} />
      </div>
      <figcaption className="dlx-lens-panel dl-glass dl-glass-dense">
        <div className="dl-seg dlx-lens-seg" role="radiogroup" aria-label={`Show ${city.label} on`} onKeyDown={onKey} style={{ "--n": 2, "--i": mode === "pass" ? 1 : 0 } as CSSProperties}>
          <span className="dl-seg-thumb" aria-hidden="true" />
          {(["free", "pass"] as Mode[]).map((m) => (
            <button key={m} type="button" role="radio" data-mode={m} aria-checked={mode === m} tabIndex={mode === m ? 0 : -1} onClick={() => choose(m)}>
              {m === "free" ? "Free" : "With a pass"}
            </button>
          ))}
        </div>
        <p className="dlx-lens-count" aria-live="polite">
          {city.live ? (
            <>
              <strong>{mode === "pass" ? `All ${counts.all.toLocaleString("en-GB")}` : `${counts.open.toLocaleString("en-GB")} of ${counts.all.toLocaleString("en-GB")}`}</strong>
              <span>companies hiring in {city.label}, open to you</span>
            </>
          ) : (
            <>
              <strong>{mode === "pass" ? "Every company" : "1 in 4 companies"}</strong>
              <span>hiring in {city.label}, open to you</span>
            </>
          )}
        </p>
        {shown.length > 1 && (
          <div className="dlx-lens-cities" role="group" aria-label="City shown">
            {shown.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === city.id} onClick={() => onShow(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        )}
        {others.length > 0 && (
          <p className="dlx-lens-more">
            The same goes for {others.map((c) => `${c.companies.toLocaleString("en-GB")} in ${c.label}`).join(", ")}. One pass opens every city.
          </p>
        )}
        <p className="dlx-lens-key">
          <span>
            <i className="on" aria-hidden="true" />
            {mode === "pass" ? "Every role and employer link" : "Open on Free, half of their roles"}
          </span>
          {mode === "free" && (
            <span>
              <i aria-hidden="true" />
              Locked on Free
            </span>
          )}
        </p>
      </figcaption>
    </figure>
  );
}

export default function PassPricing({ city: primary, more = [], cities = [] }: { city: LiveCity; /** Other loaded cities, for the lens. */ more?: LiveCity[]; cities?: LiveGeo[] }) {
  const shown = [primary, ...more.filter((c) => c.live && c.id !== primary.id && c.places.length > 0)];
  const [shownId, setShownId] = useState(primary.id);
  const lensCity = shown.find((c) => c.id === shownId) ?? primary;
  const city = primary;
  const others = cities.filter((c) => c.id !== city.id && c.companies > 0);
  const allCompanies = city.companies + others.reduce((t, c) => t + c.companies, 0);
  const everywhere = cityNames([city, ...others]);
  const access = useAccess();
  const sound = useInteractionSound();
  const [chosen, setChosen] = useState<PlanId>("monthly");
  const [pricingRef, pricingVisible] = useInView<HTMLElement>();
  useTrackPassView(pricingVisible, [chosen], "landing");
  const [mode, setMode] = useState<Mode>("free");
  const userMoved = useRef(false);
  const segRef = useRef<HTMLDivElement>(null);
  const p = plan(chosen);
  const save = savingVsMonthly(p);
  const lens = (m: Mode, by: "user" | "auto" | "hover") => {
    if (by === "auto" && userMoved.current) return;
    if (by === "hover") {
      userMoved.current = true;
      setMode(m);
      return;
    }
    if (by === "user") {
      userMoved.current = true;
      if (m !== mode) sound.play("toggle");
    }
    setMode(m);
  };
  const pick = (id: PlanId, focus = false) => {
    if (id !== chosen) sound.play("toggle");
    setChosen(id);
    lens("pass", "user");
    if (focus) requestAnimationFrame(() => segRef.current?.querySelector<HTMLElement>(`[data-plan="${id}"]`)?.focus());
  };
  const onSegKey = (e: KeyboardEvent) => {
    const i = ORDER.indexOf(chosen);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      pick(ORDER[(i + 1) % 3]!, true);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      pick(ORDER[(i + 2) % 3]!, true);
    }
  };
  const ctaLogos = useMemo(
    () =>
      city.places
        .filter((x) => !x.locked)
        .sort((a, b) => b.roles - a.roles)
        .slice(0, 5),
    [city.places],
  );
  const busy = access.busy === chosen;
  const owned = access.active && !access.admin;
  return (
    <section ref={pricingRef} className="dlx-pricing" id="pricing" aria-labelledby="pricing-title">
      <div className="dlx-head">
        <span className="dl-label dl-ink2">Friendly pricing</span>
        <h2 id="pricing-title" className="dlx-rv">
          Every role, for about a coffee a week.
        </h2>
        <p className="dlx-rv">Explore free with 1 in 4 companies open. Take a pass for as long as your search lasts.</p>
      </div>

      <PassLens shown={shown} onShow={setShownId} others={others.filter((c) => c.id !== lensCity.id).concat(lensCity.id !== primary.id ? [{ id: primary.id, label: primary.label, lat: primary.lat, lng: primary.lng, roles: primary.roles, companies: primary.companies }] : [])} city={lensCity} mode={mode} onMode={lens} />

      <div className="dlx-price-grid">
        <article className="dlx-price-card dlx-free-card dlx-rv" aria-labelledby="free-title" onPointerEnter={() => lens("free", "hover")} onFocus={() => lens("free", "hover")}>
          <header className="dlx-price-head">
            <span className="dl-label dl-ink2" id="free-title">
              Free
            </span>
            <span className="dlx-pill">Forever</span>
          </header>
          <div className="dlx-amount">
            <strong>£0</strong>
            <span>no card needed</span>
          </div>
          <p className="dlx-per-day">Try the whole map first</p>
          <ul className="dlx-incl">
            <li>The whole map, search and the map tour</li>
            <li>1 in 4 companies open, half of their roles</li>
            <li>Save roles and track applications</li>
          </ul>
          <AppLink href="/map" className="dl-btn dl-btn-ghost dl-btn-lg">
            Start exploring free
          </AppLink>
          <p className="dlx-fine">No account needed to explore.</p>
        </article>

        <article className="dlx-price-card dlx-pass-card dlx-rv" aria-labelledby="pass-title" onPointerEnter={() => lens("pass", "hover")}>
          <header className="dlx-price-head">
            <span className="dl-label" id="pass-title">
              EzJobs pass
            </span>
            {chosen !== "weekly" && (
              <span className={`dlx-pill dlx-pill-cyan ${chosen === "quarterly" ? "is-save" : ""}`}>{chosen === "monthly" ? "Most chosen" : `Save ${save}%`}</span>
            )}
          </header>
          <div
            ref={segRef}
            className="dl-seg dlx-pass-length"
            role="radiogroup"
            aria-label="How long is your search?"
            onKeyDown={onSegKey}
            style={{ "--n": 3, "--i": ORDER.indexOf(chosen) } as CSSProperties}
          >
            <span className="dl-seg-thumb" aria-hidden="true" />
            {ORDER.map((id) => (
              <button key={id} type="button" role="radio" data-plan={id} aria-checked={chosen === id} tabIndex={chosen === id ? 0 : -1} onClick={() => pick(id)}>
                {LENGTH[id]}
              </button>
            ))}
          </div>
          <div className="dlx-amount" aria-live="polite">
            <strong>
              <Odometer value={p.price.toFixed(2)} />
              <span className="sr-only">£{p.price.toFixed(2)}</span>
            </strong>
            <span>{PER[chosen]}</span>
          </div>
          <p className="dlx-per-day">
            About {perDay(p)}p a day · {FEELS[chosen]}
          </p>
          <ul className="dlx-incl">
            <li>
              <strong>Every company and every role</strong> on the map
            </li>
            <li>Every employer link, to apply on their site</li>
            <li>Map tour, tracker and sync across devices</li>
            <li>Renews until you cancel, any time, from your account</li>
          </ul>
          {owned || access.admin ? (
            <AppLink href="/map" className="dl-btn dl-btn-primary dl-btn-lg">
              Open the map
            </AppLink>
          ) : (
            <button
              type="button"
              className="dl-btn dl-btn-primary dl-btn-lg"
              disabled={busy}
              onClick={() => {
                sound.play("expand");
                void access.checkout(chosen);
              }}
            >
              {busy ? "Opening secure checkout…" : `Get the ${p.label.toLowerCase()} pass`}
            </button>
          )}
          <p className="dlx-fine" role={access.error ? "alert" : undefined}>
            {access.admin
              ? "Administrators already have full access."
              : owned
                ? "Your pass is active. Manage it from your account."
                : access.error || "Secure checkout by Stripe · Promotion codes welcome"}
          </p>
        </article>
      </div>

      <div className="dlx-cta-band dlx-rv">
        <div className="dlx-cta-copy">
          {ctaLogos.length > 0 && <span className="dlx-cta-logos" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ctaLogos.map((x) => logoTileHtml(x, 40)).join("") }} />}
          <span className="dl-label dl-ink2">
            {city.live ? `${allCompanies.toLocaleString("en-GB")} companies hiring in ${everywhere} right now` : `Companies hiring in ${everywhere} right now`}
          </span>
          <h3>Your next role could already be on the map.</h3>
          <p>Explore free first. Take a pass when you are ready to apply everywhere.</p>
        </div>
        <div className="dlx-cta-actions">
          <AppLink href="/map" className="dl-btn dl-btn-primary dl-btn-lg">
            Explore jobs free
          </AppLink>
          <AppLink href="/login?mode=signup" className="dl-btn dl-btn-ghost dl-btn-lg">
            Create an account
          </AppLink>
        </div>
      </div>
    </section>
  );
}
