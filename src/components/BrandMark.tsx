import { useState } from "react";
import type { Company } from "../data/companies";
import { logoDomains } from "../data/logoDomains";
import { publicEdge } from "../lib/publicRead";
const available = new Set([
  "monzo",
  "notion",
  "linear",
  "figma",
  "google",
  "stripe",
  "deliveroo",
  "airbnb",
  "anthropic",
  "etsy",
  "datadog",
  "spotify",
  "squarespace",
  "n26",
  "personio",
  "contentful",
  "zalando",
  "sumup",
  "swiggy",
  "postman",
  "zerodha",
]);
/** The host the logo service looks up; the server validates it again. */
export function logoHost(website: string): string | null {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(website) ? website : `https://${website}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return /^[a-z0-9.-]+\.[a-z]{2,63}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}
const BOARD = /^https:\/\/([a-z0-9-]+\.bamboohr\.com|jobs\.ashbyhq\.com|jobs\.(eu\.)?lever\.co|(job-)?boards(\.eu)?\.greenhouse\.io)\/[A-Za-z0-9._-]+/;
/** Where a company's logo comes from: its job board when its website is one, else its own domain. */
export function logoSource(website: string, name = ""): string | null {
  const reviewed = logoDomains[name];
  if (reviewed) return `/api/logo?domain=${encodeURIComponent(reviewed)}`;
  const board = BOARD.exec(website)?.[0];
  if (board) return `/api/logo?board=${encodeURIComponent(board)}`;
  if (/(greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|teamtailor\.com|personio\.[a-z]+|bamboohr\.com|myworkdayjobs\.com)/i.test(website)) return null;
  const host = logoHost(website);
  return host ? `/api/logo?domain=${encodeURIComponent(host)}` : null;
}
/** Icons smaller than this look blurred in a pin, so the initial is kept instead. */
const MIN_LOGO_PX = 32;
const failedLogos = new Set<string>();
const lightLogos = new Set<string>();
/** A logo drawn in white (or near-white) vanishes on the white tile; such logos get a dark tile instead. */
function isLightLogo(img: HTMLImageElement): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let ink = 0, light = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 40) continue;
      ink++;
      if (data[i]! > 225 && data[i + 1]! > 225 && data[i + 2]! > 225) light++;
    }
    return ink > 20 && light / ink > 0.85;
  } catch {
    return false;
  }
}

// Bundled marks keep their tinted mask. Every other company shows its real
// icon from /api/logo (user request 19 October 2026: no A, B, C, D letters),
// drawn over its initial so nothing is empty while it loads or if none exists.
export default function BrandMark({
  company,
  small = false,
}: {
  company: Pick<Company, "name" | "website" | "color" | "ink" | "mark">;
  small?: boolean;
}) {
  const name = company.name.toLowerCase();
  const host = name === "wise" || available.has(name) ? null : logoSource(company.website ?? "", company.name);
  const [state, setState] = useState<"loading" | "ready" | "failed">(
    host && failedLogos.has(host) ? "failed" : "loading",
  );
  const [light, setLight] = useState(!!host && lightLogos.has(host));
  const showLogo = !!host && state !== "failed";
  return (
    <span
      className={`brand-mark ${small ? "small" : ""} brand-${name} ${showLogo && state === "ready" ? "has-logo" : ""} ${light ? "light-logo" : ""}`}
      style={{ background: company.color, color: company.ink || "#243329" }}
      aria-hidden="true"
    >
      {available.has(name) ? (
        <span
          className="brand-symbol"
          style={{
            maskImage: `url(/brands/${name}.svg)`,
            WebkitMaskImage: `url(/brands/${name}.svg)`,
          }}
        />
      ) : (
        <>
          <span className="brand-initial">{company.mark}</span>
          {showLogo && (
            <img
              className="brand-logo"
              crossOrigin="anonymous"
              referrerPolicy="no-referrer"
              src={publicEdge + host}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onLoad={(event) => {
                if (event.currentTarget.naturalWidth < MIN_LOGO_PX) {
                  failedLogos.add(host);
                  setState("failed");
                } else {
                  if (isLightLogo(event.currentTarget)) {
                    lightLogos.add(host);
                    setLight(true);
                  }
                  setState("ready");
                }
              }}
              onError={({ currentTarget }) => {
                if (currentTarget.src.startsWith(publicEdge)) {
                  currentTarget.src = host;
                  return;
                }
                failedLogos.add(host);
                setState("failed");
              }}
            />
          )}
        </>
      )}
    </span>
  );
}
