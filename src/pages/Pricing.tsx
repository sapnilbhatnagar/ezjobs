import { useState } from "react";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import { Lock, MapPin, Shield, Sparkles } from "lucide-react";
import Brand from "../components/Brand";
import PricingTiles from "../components/PricingTiles";
import SoundToggle from "../components/SoundToggle";
import { useAccess } from "../lib/Access";
import { AppLink } from "../lib/navigation";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import "../landing-v2.css";
import "../surfaces.css";

export default function Pricing() {
  const parent = useTheme();
  const [theme] = useState(() => tealTheme(parent));
  const access = useAccess();
  const cancelled =
    new URLSearchParams(location.search).get("checkout") === "cancelled";
  return (
    <ThemeProvider theme={theme}>
      <div className="lp pricing-page" data-palette="cyan" style={tealVars}>
        <header className="lp-nav">
          <Brand />
          <div className="lp-nav-end">
            <SoundToggle />
            <AppLink href="/login" className="lp-login">
              Your account
            </AppLink>
            <Button component={AppLink} href="/map" variant="contained">
              Open the map
            </Button>
          </div>
        </header>
        <main className="pricing-main">
          <section className="lp-pricing" aria-labelledby="pricing-title">
            <div className="lp-section-head">
              <span className="lp-eyebrow">Friendly pricing</span>
              <h1 id="pricing-title">Every role, for pennies a day.</h1>
              <p>
                Start free with 1 in 4 companies open. Pick a pass when you are
                ready to see them all. Cancel any time.
              </p>
            </div>
            {cancelled && (
              <p className="pricing-banner" role="status">
                Checkout was cancelled. Nothing was charged.
              </p>
            )}
            {access.active && (
              <p className="pricing-banner positive" role="status">
                {access.admin && !access.plan
                  ? "You have administrator access to every role."
                  : "Your pass is active. Every company and role is open."}
              </p>
            )}
            <PricingTiles showFree />
            {access.error && (
              <p className="paywall-error" role="alert">
                {access.error}
              </p>
            )}
            <ul className="pricing-points">
              <li>
                <MapPin size={18} /> Every role and employer link on the map
              </li>
              <li>
                <Sparkles size={18} /> Map tour, tracker and sync included
              </li>
              <li>
                <Shield size={18} /> Secure checkout by Stripe, coupons
                welcome
              </li>
              <li>
                <Lock size={18} /> Cancel any time from your account
              </li>
            </ul>
          </section>
        </main>
      </div>
    </ThemeProvider>
  );
}
