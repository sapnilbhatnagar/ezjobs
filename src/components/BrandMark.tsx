import type { Company } from "../data/companies";
const available = new Set([
  "monzo",
  "notion",
  "linear",
  "figma",
  "wise",
  "google",
  "stripe",
  "miro",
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
  "razorpay",
  "swiggy",
  "postman",
  "zerodha",
]);
export default function BrandMark({
  company,
  small = false,
}: {
  company: Company;
  small?: boolean;
}) {
  const name = company.name.toLowerCase();
  return (
    <span
      className={`brand-mark ${small ? "small" : ""} brand-${name}`}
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
        company.mark
      )}
    </span>
  );
}
