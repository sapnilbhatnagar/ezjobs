import { Dialog, IconButton } from "@mui/material";
import { Lock, Sparkles, X } from "lucide-react";
import { PRICING } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { tealVars } from "../lib/marketingTheme";
import PricingTiles from "./PricingTiles";

export default function Paywall({
  open,
  reason,
  celebrate,
  onClose,
}: {
  open: boolean;
  reason?: string;
  celebrate: boolean;
  onClose: () => void;
}) {
  const access = useAccess();
  const { user } = useAuth();
  if (celebrate)
    return (
      <Dialog
        open
        onClose={onClose}
        className="paywall-dialog celebrate"
        aria-labelledby="paywall-title"
        style={tealVars as React.CSSProperties}
      >
        <div className="paywall-burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <div className="paywall-body">
          <span className="paywall-badge">
            <Sparkles size={20} />
          </span>
          <h2 id="paywall-title">{access.active ? "Your pass is active." : "Confirming your payment"}</h2>
          <p>
            {access.active
              ? "You can now open every employer’s application page. Read the full description here or there."
              : "We’re confirming your payment. Your roles should open in a few seconds."}
          </p>
          <button className="pricing-cta wide" onClick={onClose}>
            Continue
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="paywall-dialog"
      aria-labelledby="paywall-title"
      maxWidth={false}
      style={tealVars as React.CSSProperties}
    >
      <IconButton className="paywall-close" aria-label="Close plans" onClick={onClose}>
        <X size={18} />
      </IconButton>
      <div className="paywall-body">
        <span className="paywall-badge">
          <Lock size={18} />
        </span>
        <h2 id="paywall-title">Access every employer link</h2>
        <p>
          {reason
            ? `Unlock ${reason}. `
            : "Preview every job for free. "}
          The weekly pass costs £{PRICING[0].price} and opens all of them. Read each full description here or on the employer’s page. Weekly, monthly and quarterly passes renew until you cancel in your account.
        </p>
        <PricingTiles compact />
        {access.error && (
          <p className="paywall-error" role="alert">
            {access.error}
          </p>
        )}
        <p className="paywall-fine">
          {user
            ? "Secure checkout by Stripe. You can enter a coupon at checkout."
            : "Sign in or create a free account to continue to Stripe. You can enter a coupon at checkout."}
          {" "}Daily savings compare the quarterly and monthly passes.
        </p>
      </div>
    </Dialog>
  );
}
