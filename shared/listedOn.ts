// Where EzJobs is listed. `icon` is the site's place in the picture of logos (listed-on.webp), from the left.
// Several of these list EzJobs free in return for a link on the homepage, so build-product.mjs writes the same links
// into the page for their checkers. Keep it short: many swapped links look like a link scheme.
/** An empty url means a mention without a link. */
export type Listing = [url: string, name: string, icon: number];
/** Sites with a public page about EzJobs. The first two also stand at the top of the Job List. */
export const listedOn: Listing[] = [
  ["", "TrustMRR", 0], // The founder wants the mention only, 23 December 2026.
  ["https://www.codehype.ai/product/ezjobs", "CodeHype", 1],
  ["https://peerlist.io/sapnilbhatnagar/project/ezjobs", "Peerlist", 2],
  ["https://www.scrolllaunch.com/products/ezjobs", "ScrollLaunch", 3],
  ["https://twelve.tools/", "Twelve Tools", 4],
];
/** Launches still ahead, shown after "and soon". Move a site up once its page about EzJobs is live. */
export const launchingOn: Listing[] = [
  ["https://www.betterlaunch.co/", "BetterLaunch", 5],
  ["https://nicklaunches.com/", "Nick Launches", 6],
  ["https://www.foundrlist.com/", "FoundrList", 7],
  ["https://fazier.com/", "Fazier", 8],
];
