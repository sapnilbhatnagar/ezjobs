/** Only hosted Recruitee offers. Custom domains, redirects and embedded forms stay manual. */
export function offerUrl(url: string) {
  const match = /^https:\/\/([a-z0-9][a-z0-9-]{0,61}[a-z0-9])\.recruitee\.com\/o\/([a-zA-Z0-9_-]{1,200})(?:\/c\/new)?\/?$/.exec(url);
  if (!match) return null;
  const [, tenant, slug] = match;
  const origin = 'https://' + tenant + '.recruitee.com';
  return { slug, page: origin + '/o/' + slug, api: origin + '/api/offers/' + slug };
}

export interface ApplicationForm {
  id: number;
  url: string;
  title: string;
  employer: string;
  phone: "required" | "optional" | "off";
  questions: { id: number; label: string; required: boolean; kind: "boolean" | "string" | "text" }[];
}
