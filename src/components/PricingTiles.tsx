import { type CSSProperties } from "react";
import { BookOpen, CalendarDays, CalendarRange, Calendar } from "lucide-react";
import { LIFETIME, lifetimeOpen, PASSES, PRICING, perDay, savingVsMonthly, type PlanId } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { AppLink } from "../lib/navigation";
import Spinner from "./Spinner";
import { useInView } from "../lib/useInView";
import "../pricing.css";
import { useTrackPassView } from "../lib/useAnalytics";

const per = { weekly: "week", monthly: "month", quarterly: "3 months" } as const;
const icons = { weekly: Calendar, monthly: CalendarDays, quarterly: CalendarRange };

function Price({ price, label }: { price: number; label: string }) {
  const [pounds, pence] = price.toFixed(2).split(".");
  return (
    <strong className="pricing-value" aria-label={label}>
      <small>£</small>
      {pounds}
      {price % 1 ? <small>.{pence}</small> : null}
    </strong>
  );
}

export default function PricingTiles({
  compact = false,
  showFree = false,
}: {
  compact?: boolean;
  showFree?: boolean;
}) {
  const access = useAccess();
  const [ref, inView] = useInView<HTMLDivElement>();
  const once = lifetimeOpen() || access.plan === LIFETIME.id;
  useTrackPassView(inView, (once ? PASSES : PRICING).map((p) => p.id), compact ? "paywall" : "pricing");
  return (
    <div
      ref={ref}
      className={`pricing-tiles ${compact ? "compact" : ""}`}
      data-play={inView}
    >
      {showFree && (
        <article className="pricing-tile free" style={{ "--tile-order": 0 } as CSSProperties}>
          {!compact && <BookOpen className="plan-symbol" aria-hidden="true" />}
          <span className="pricing-name">Free</span>
          <Price price={0} label="£0" />
          <span className="pricing-per">no card needed</span>
          <p className="pricing-day">Preview every job</p>
          {!compact && <span className="pricing-feels">Thousands of free applications</span>}
          <AppLink className="pricing-cta ghost" href="/">
            Start exploring
          </AppLink>
        </article>
      )}
      {PRICING.map((plan, i) => {
        const saving = savingVsMonthly(plan);
        const current = access.active && access.plan === plan.id;
        const popular = "popular" in plan && plan.popular;
        const Icon = icons[plan.id];
        return (
          <article
            key={plan.id}
            className={`pricing-tile plan-${plan.id} ${popular ? "popular" : ""} ${current ? "current" : ""}`}
            style={{ "--tile-order": i + 1 } as CSSProperties}
          >
            {saving > 0 && <span className="pricing-flag save">Save {saving}% per day</span>}
            {!compact && <Icon className="plan-symbol" aria-hidden="true" />}
            <span className="pricing-name">{plan.label}</span>
            <Price
              price={plan.price}
              label={`£${plan.price} per ${per[plan.id]}`}
            />
            <span className="pricing-per">per {per[plan.id]}</span>
            <p className="pricing-day">About {perDay(plan)}p a day</p>
            {!compact && <span className="pricing-feels">Renews every {per[plan.id]}</span>}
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
                `Choose ${plan.label.toLowerCase()}`
              )}
            </button>
          </article>
        );
      })}
      {once && (
        <article
          className={`pricing-tile plan-lifetime ${access.active && access.plan === LIFETIME.id ? "current" : ""}`}
          style={{ "--tile-order": PRICING.length + 1 } as CSSProperties}
        >
          <Price price={LIFETIME.price} label={`£${LIFETIME.price} once`} />
          <div>
            <span className="pricing-name">{LIFETIME.label}</span>
            <span className="pricing-per">One payment for as long as EzJobs runs. Nothing renews.{compact && ` First ${LIFETIME.seats} people, until 31 January 2027.`}</span>
          </div>
          <p className="pricing-day">First {LIFETIME.seats} people, until 31 January 2027</p>
          <button
            className="pricing-cta"
            disabled={!!access.busy || (access.active && access.plan === LIFETIME.id)}
            onClick={() => void access.checkout(LIFETIME.id)}
          >
            {access.busy === LIFETIME.id ? (
              <Spinner size={16} label="Opening secure checkout" />
            ) : access.active && access.plan === LIFETIME.id ? (
              "Your plan"
            ) : (
              "Choose lifetime"
            )}
          </button>
        </article>
      )}
      {!compact && (
        <p className="pricing-includes">
          Daily costs compare a 30-day month with a 91-day quarter. You pay the full pass price each time it renews.
        </p>
      )}
    </div>
  );
}
