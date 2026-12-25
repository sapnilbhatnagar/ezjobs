// Shared by the site and the extension service worker. Drop referral parameters
// and fragments so the handoff can match one unambiguous application path.
export function extensionTarget(url: string): string | null {
  if (!url || url.length > 2048) return null;
  const path = url.split(/[?#]/, 1)[0].replace(/\/$/, "");
  if (/^https:\/\/job-boards\.greenhouse\.io\/[a-z\d_-]{1,100}\/jobs\/\d{1,20}$/i.test(path)) return path;
  if (/^https:\/\/jobs\.(?:eu\.)?lever\.co\/[a-z\d_-]{1,100}\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?:\/apply)?$/i.test(path))
    return path.replace(/\/apply$/i, "") + "/apply";
  return null;
}
