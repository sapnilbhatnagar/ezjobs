import { PRICING, perDay, savingVsMonthly, type PlanId } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import Spinner from "./Spinner";
import "../pricing.css";

const per = { weekly: "week", monthly: "month", quarterly: "3 months" } as const;

/** Small tiles, large value: the price is the hero, the daily cost makes it human. */
export default function PricingTiles({
  compact = false,
  showFree = false,
}: {
  compact?: boolean;
  showFree?: boolean;
}) {
  const access = useAccess();
  return (
    <div className={`pricing-tiles ${compact ? "compact" : ""}`}>
      {showFree && (
        <article className="pricing-tile free" style={{ "--tile-order": 0 } as React.CSSProperties}>
          <span className="pricing-name">Free</span>
          <strong className="pricing-value">
            <small>£</small>0
          </strong>
          <span className="pricing-per">forever</span>
          <p className="pricing-day">1 in 10 roles open</p>
          <span className="pricing-note">Map, search, save and tour</span>
        </article>
      )}
      {PRICING.map((plan, i) => {
        const saving = savingVsMonthly(plan);
        const current = access.active && access.plan === plan.id;
        const [pounds, pence] = plan.price.toFixed(2).split(".");
        return (
          <article
            key={plan.id}
            className={`pricing-tile ${"popular" in plan && plan.popular ? "popular" : ""} ${current ? "current" : ""}`}
            style={{ "--tile-order": i + 1 } as React.CSSProperties}
          >
            {"popular" in plan && plan.popular && (
              <span className="pricing-flag">Most chosen</span>
            )}
            {saving > 0 && <span className="pricing-flag save">Save {saving}%</span>}
            <span className="pricing-name">{plan.label}</span>
            <strong className="pricing-value" aria-label={`£${plan.price} per ${per[plan.id]}`}>
              <small>£</small>
              {pounds}
              <small>.{pence}</small>
            </strong>
            <span className="pricing-per">per {per[plan.id]}</span>
            <p className="pricing-day">
              About {perDay(plan)}p a day
            </p>
            {!compact && <span className="pricing-note">{plan.note}</span>}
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
