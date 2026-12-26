/** A role from the job index: the employer, then a short fingerprint of the advert. */
export const isIndexRole = (id: string) => /^[a-z0-9][a-z0-9-]*-x[0-9a-f]{12}$/.test(id);
/** Index roles have their own address, so robots.txt can keep crawlers to the pages meant for search. */
export const rolePath = (id: string) => (isIndexRole(id) ? "/role/" : "/job/") + encodeURIComponent(id);
