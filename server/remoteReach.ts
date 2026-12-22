// Where a remote role says its people may live, when it names a region or the whole world instead of
// a country. Only the employer's own words count. A bare "Remote" says nothing about where, so it
// opens nothing: it is listed without a country.
import { AFRICA, ASIA, EUROPE, LATIN, MIDDLE_EAST, NORTH, WORLD } from "../shared/jobIndex/reach.ts";

const regions: [RegExp, number][] = [
  [/\bemea\b/i, EUROPE | AFRICA | MIDDLE_EAST], [/\b(?:europe|european union|eu|eea)\b/i, EUROPE], [/(?<!south[ -])\bafrica\b/i, AFRICA], [/\b(?:mena|middle east)\b/i, MIDDLE_EAST],
  [/\b(?:apac|asia(?:[ -]pacific)?)\b/i, ASIA], [/\b(?:latam|latin america|south america|central america)\b/i, LATIN], [/\bamericas\b/i, LATIN | NORTH], [/\bnorth america\b/i, NORTH],
];
const world = /\b(?:worldwide|world[ -]wide|global(?:ly)?|anywhere in the world|any country)\b/i;
const refused = /\b(?:excluding|except|outside of|not (?:in|available|open))\b/i;
const plain = /^[\s\W]*(?:(?:fully|100%|completely)\s+)?(?:remote|anywhere|global(?:ly)?|worldwide|work from home|home ?office|home[ -]based|distributed)(?:[\s\W]+(?:remote|anywhere|only|first|position|role|job|global(?:ly)?|worldwide))*[\s\W]*$/i;
/** "Remote", "Fully remote" or "Remote, Worldwide": a label that names no place at all. */
export const placeless = (label: string | null | undefined) => !label?.trim() || plain.test(label);
/** A remote label the job index can list without a country, exactly as the employer wrote it. */
export const roams = (label: string | null | undefined) => placeless(label) || (label!.length <= 200 && !refused.test(label!) && (world.test(label!) || regions.some(([r]) => r.test(label!))));
/** What the employer may still ask for further down the advert. */
const limits = /\b(?:(?:must|need to|should|required to|have to|you(?:['’]re| are)) (?:currently |already |also )?(?:be )?(?:currently |already |permanently )?(?:resid\w+|liv\w+|located|based)|(?:authori[sz]ed|eligible|eligibility|right|permitted|permission|authori[sz]ation) to (?:live and )?work|(?:US|U\.S\.|UK|EU|Canada)[ -](?:only|based)|(?:candidates|applicants|residents) (?:in|of|from|based in|located in)|anywhere (?:with)?in|time ?zones?|e-verify|401\(?k|(?:gmt|utc|cet|est|pst)\b)/i;
/** Plain statements that the role itself is open to the whole world, where the label is only "Remote". */
const stated = /\b(?:(?:from|in|within) any country(?: in the world)?|work(?:ing)? (?:remotely )?from anywhere in the world|(?:is|are) (?:a |an )?(?:fully |100% |completely )?(?:globally|worldwide) remote|remote (?:role|position|job)?,? ?(?:open )?(?:worldwide|anywhere in the world)|open to (?:candidates|applicants|people) (?:worldwide|globally|anywhere in the world|from any country|from anywhere in the world))\b/i;
/** "Work from anywhere in the world for four weeks a year" is a holiday, not an address. */
const perk = /\b(?:weeks?|days?|months?|per year|a year|each year|annually|perk|sabbatical)\b/i;

/** The regions a remote role is open to, as bits. `named` tells which parts of a label name a country or town. */
export function reachOf(label: string | null | undefined, named: (part: string) => boolean, text: string): number {
  const all = (label ?? "").trim();
  if (all.length > 500 || refused.test(all)) return 0;
  const sentences = text.split(/\n|\s[*•·]\s?|(?<=[.!?;])\s+/), limiting = sentences.filter((s) => limits.test(s));
  let open = 0, narrower = false;
  for (const part of all.split(/[;\n•·&|/]|\s+(?:or|and)\s+|,\s*(?=remote\b)/i).map((p) => p.trim()).filter(Boolean)) {
    // "Europe, France, Paris" is an address. "UK; Europe" is a choice.
    if (named(part)) { narrower = true; continue; }
    const found = regions.filter(([r]) => r.test(part));
    // One that repeats the region limits nothing: "must be based in EMEA".
    for (const [r, bits] of found) if (limiting.every((s) => r.test(s))) open |= bits;
    if (found.length) narrower = true;
  }
  if (!narrower && placeless(all) && !limiting.length && (world.test(all) ? !!text : sentences.some((s) => stated.test(s) && !perk.test(s)))) open |= WORLD;
  return open;
}
