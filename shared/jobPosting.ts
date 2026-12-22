// Google's job data for one advert that anyone can read in full. Everything here is stated by the
// employer. Nothing is estimated, and whatever is unclear is left out.
// Rules: developers.google.com/search/docs/appearance/structured-data/job-posting
export type PostingPlace = [locality: string, region: string, country: string];
export interface Posting {
  title: string; employer: string; site?: string; url: string;
  /** The whole advert as paragraphs of HTML, and its length as plain text. */
  description: string; length: number;
  /** The employer's own posting time, or the day alone when that is all it gives. */
  posted: string;
  places: PostingPlace[];
  /** Countries a fully remote person may live in, only where the advert names them. */
  remote?: string[];
  pay?: { min: number; max: number; currency: string } | null;
  /** The employer's own number for the advert. */
  reference?: string;
  intern?: boolean;
}

export function jobPosting(p: Posting) {
  if (p.length < 300 || (!p.places.length && !p.remote?.length)) return null;
  const places = p.places.map(([locality, region, country]) => ({
    "@type": "Place", address: { "@type": "PostalAddress", ...(locality && { addressLocality: locality }), ...(region && { addressRegion: region }), addressCountry: country },
  }));
  return {
    "@context": "https://schema.org", "@type": "JobPosting", title: p.title, description: p.description, datePosted: p.posted, url: p.url,
    hiringOrganization: { "@type": "Organization", name: p.employer, ...(p.site && { sameAs: p.site }) },
    ...(places.length && { jobLocation: places.length === 1 ? places[0] : places }),
    ...(p.remote?.length && { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: p.remote.map((name) => ({ "@type": "Country", name })) }),
    ...(p.pay && { baseSalary: { "@type": "MonetaryAmount", currency: p.pay.currency, value: { "@type": "QuantitativeValue", ...(p.pay.max > p.pay.min ? { minValue: p.pay.min, maxValue: p.pay.max } : { value: p.pay.min }), unitText: "YEAR" } } }),
    ...(p.reference && { identifier: { "@type": "PropertyValue", name: p.employer, value: p.reference } }),
    ...(p.intern && { employmentType: "INTERN" }),
    // People finish on the employer's own form.
    directApply: false,
  };
}
