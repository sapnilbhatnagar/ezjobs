import { useEffect, useState } from "react";

/** The phone companion (26 October 2026) owns screens up to 600px: map first, one sheet, and a
 *  tab bar for Explore, Saved and You. Wider screens keep the web workspace unchanged. */
export const PHONE_QUERY = "(max-width: 600px)";

export function usePhone() {
  const [phone, setPhone] = useState(() => matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    const media = matchMedia(PHONE_QUERY);
    const update = () => setPhone(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return phone;
}

export const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
