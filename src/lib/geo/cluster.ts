// Grouping pins that would otherwise sit on top of each other.
//
// Clustering happens in SCREEN space, not geographic space, and that is the
// whole trick. Two offices 300 metres apart are one blob at zoom 11 and two
// clearly separate pins at zoom 15, so the question is never "are these close"
// but "would these overlap at the size we are about to draw them". Working in
// pixels means the rule is stated once and holds at every zoom level for free.

export interface Placed<T> {
  item: T;
  x: number;
  y: number;
}

export interface Cluster<T> {
  /** Screen position: the mean of the members, so a cluster sits in the middle
   *  of what it stands for rather than on whichever pin happened to seed it. */
  x: number;
  y: number;
  members: T[];
  /** The member a single-item cluster is, and the one a group is labelled by.
   *  Always members[0], named so callers do not re-derive it. */
  lead: T;
}

/** Greedy screen-space clustering.
 *
 *  Greedy rather than a grid because a grid puts its seams somewhere, and two
 *  pins either side of a seam stay drawn on top of each other however tight
 *  the cells are. Greedy has no seams: a pin joins the first cluster it is
 *  close enough to, and the caller's ordering decides which that is.
 *
 *  Determinism is a requirement, not a nicety. The map re-clusters on every
 *  frame of a drag, and a clusterer that reordered its output would make the
 *  labels flicker between members while the reader's hand was still moving.
 *  So the input order is respected exactly and nothing here sorts: callers
 *  hand this a stable order (see orderForClustering) and get a stable answer.
 */
export function clusterByPixel<T>(
  placed: Placed<T>[],
  radius: number,
): Cluster<T>[] {
  const out: Cluster<T>[] = [];
  const taken = new Array(placed.length).fill(false);
  const r2 = radius * radius;

  for (let i = 0; i < placed.length; i++) {
    if (taken[i]) continue;
    taken[i] = true;
    const seed = placed[i];
    const members = [seed.item];
    let sx = seed.x;
    let sy = seed.y;

    for (let j = i + 1; j < placed.length; j++) {
      if (taken[j]) continue;
      const dx = placed[j].x - seed.x;
      const dy = placed[j].y - seed.y;
      // Compared against the SEED, not against the running centroid. A
      // centroid moves as members join, so a chain of pins each just inside
      // the radius of the last would swallow the whole map into one cluster.
      if (dx * dx + dy * dy <= r2) {
        taken[j] = true;
        members.push(placed[j].item);
        sx += placed[j].x;
        sy += placed[j].y;
      }
    }

    out.push({
      x: sx / members.length,
      y: sy / members.length,
      members,
      lead: members[0],
    });
  }
  return out;
}

/** The order pins are offered to the clusterer in, and therefore which one
 *  gets to name a group.
 *
 *  Most open roles first, then by name. A candidate scanning the map is
 *  looking for somewhere to apply, so when three pins collapse into one the
 *  label should be the company with roles to apply to, not whichever happened
 *  to sort first alphabetically. The name is the tiebreak purely so the result
 *  never depends on the order rows came back from the database.
 *
 *  A pinned selection always leads, so selecting a company from the list never
 *  hides it inside a cluster labelled with someone else's name. */
export function orderForClustering<
  T extends { slug: string; openJobs: number | null },
>(items: T[], selectedSlug?: string | null): T[] {
  return [...items].sort((a, b) => {
    if (a.slug === selectedSlug) return -1;
    if (b.slug === selectedSlug) return 1;
    const an = a.openJobs ?? -1;
    const bn = b.openJobs ?? -1;
    if (an !== bn) return bn - an;
    return a.slug.localeCompare(b.slug);
  });
}
