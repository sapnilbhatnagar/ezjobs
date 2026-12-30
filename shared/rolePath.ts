/** A role from the job index: the employer, then a short fingerprint of the advert. */
export const isIndexRole = (id: string) => /^[a-z0-9][a-z0-9-]*-x[0-9a-f]{12}$/.test(id);
/** Keep the original visitor link for every index role. The Directory knows which also have a search address. */
export const rolePath = (id: string) => (isIndexRole(id) ? "/role/" : "/job/") + encodeURIComponent(id);
