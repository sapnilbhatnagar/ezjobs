import { useEffect, useState, type CSSProperties } from "react";
import { PRICING, perDay, savingVsMonthly, type PlanId } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { AppLink } from "../lib/navigation";
import Spinner from "./Spinner";
import { PlanArt, useInView } from "./LandingArt";
import "../pricing.css";

const per = { weekly: "week", monthly: "month", quarterly: "3 months" } as const;
// Everyday comparisons, so the price reads as small as it is.
const feels = {
  weekly: "About one coffee a week",
  monthly: "Less than a lunch out",
  quarterly: "About £2.15 a week",
} as const;
const perks = {
  weekly: ["Every role and employer link", "Made for a sprint of applying"],
  monthly: ["Every role and employer link", "Map tour, tracker and sync"],
  quarterly: ["Every role and employer link", "A whole move, start to offer"],
} as const;

/** Counts up to the price once on screen; still and exact under reduced motion. */
function useCountUp(target: number, run: boolean) {
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (!run || reduced) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, target]);
  return value;
}

function Price({ price, run, label }: { price: number; run: boolean; label: string }) {
  const shown = useCountUp(price, run);
  const [pounds, pence] = shown.toFixed(2).split(".");
  return (
    <strong className="pricing-value" aria-label={label}>
      <small>£</small>
      {pounds}
      {price % 1 ? <small>.{pence}</small> : null}
    </strong>
  );
}

/** Small tiles, large value: the price is the hero, the daily cost makes it human. */
export default function PricingTiles({
  compact = false,
  showFree = false,
}: {
  compact?: boolean;
  showFree?: boolean;
}) {
  const access = useAccess();
  const [ref, inView] = useInView<HTMLDivElement>();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  return (
    <div
      ref={ref}
      className={`pricing-tiles ${compact ? "compact" : ""}`}
      data-play={inView}
    >
      {showFree && (
        <article className="pricing-tile free" style={{ "--tile-order": 0 } as CSSProperties}>
          <span className="pricing-flag free-flag">Free forever</span>
          {!compact && <PlanArt plan="free" />}
          <span className="pricing-name">Free</span>
          <Price price={0} run={seen} label="£0" />
          <span className="pricing-per">no card needed</span>
          <p className="pricing-day">1 in 10 roles open</p>
          <ul className="pricing-perks">
            <li>The whole map, search and tour</li>
            <li>Save roles and track them</li>
          </ul>
          <AppLink className="pricing-cta ghost" href="/map">
            Start exploring
          </AppLink>
        </article>
      )}
      {PRICING.map((plan, i) => {
        const saving = savingVsMonthly(plan);
        const current = access.active && access.plan === plan.id;
        const popular = "popular" in plan && plan.popular;
        return (
          <article
            key={plan.id}
            className={`pricing-tile plan-${plan.id} ${popular ? "popular" : ""} ${current ? "current" : ""}`}
            style={{ "--tile-order": i + 1 } as CSSProperties}
          >
            {popular && <span className="pricing-flag">Most chosen</span>}
            {saving > 0 && <span className="pricing-flag save">Save {saving}%</span>}
            {!compact && <PlanArt plan={plan.id} />}
            <span className="pricing-name">{plan.label}</span>
            <Price
              price={plan.price}
              run={seen}
              label={`£${plan.price} per ${per[plan.id]}`}
            />
            <span className="pricing-per">per {per[plan.id]}</span>
            <p className="pricing-day">About {perDay(plan)}p a day</p>
            {!compact && (
              <>
                <span className="pricing-feels">{feels[plan.id]}</span>
                <ul className="pricing-perks">
                  {perks[plan.id].map((perk) => (
                    <li key={perk}>{perk}</li>
                  ))}
                </ul>
              </>
            )}
            <button
              className="pricing-cta"
              disabled={!!access.busy || current}
              onClick={() => void access.checkout(plan.id as PlanId)}
            >
              {access.busy === plan.id ? (
                <Spinner size={16} label="Opening secure checkout" />
              ) : current ? (
                "Your plan"
              ) : (
                `Unlock ${plan.label.toLowerCase()}`
              )}
            </button>
          </article>
        );
      })}
    </div>
  );
}
