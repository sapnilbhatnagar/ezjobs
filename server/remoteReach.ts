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
const lives = /\b(?:(?:must|need to|should|required to|have to|(?<!where |country |countries |if )you(?:['’]re| are)) (?:currently |already |also )?(?:be )?(?:currently |already |permanently )?(?:resid\w+|liv\w+|located|based)|(?:authori[sz]ed|eligible|eligibility|right|permitted|permission|authori[sz]ation) to (?:live and )?work(?!(?: \w+)? (?:the |any )?country (?:where |in which |that )?you)|anywhere (?:with)?in (?!the world\b))/i;
const only = /\b(?:US|U\.S\.|UK|EU|Canada)[ -](?:only|based)\b/i, hirePay = /^\W*for (?:an? |our )?(?:US|U\.S\.|UK|EU|Canada)[ -]based (?:hires?|employees|candidates)\b.*\b(?:salary|pay|benefits)\b/i;
/** "Candidates in Poland" and "Remote within Canada" limit. "Candidates from all backgrounds" and "candidates in the first call" do not. */
const people = /\b(?:[Cc]andidates|[Aa]pplicants|[Rr]esidents) (?:in|of|from|within|based in|located in) (?:the )?(?:[A-Z]|(?:us|usa|uk|eu|latam|emea|apac|europe)\b)|\b(?:[Rr]emote(?:ly)?|(?:role|position|job) (?:is )?(?:based|located)) (?:with)?in (?:the )?[A-Z]/;
const clocks = /\btime ?zones?\b|\b(?:gmt|utc|cet|est|pst)\b/i;
/** Colleagues in many time zones limit nobody. A named zone, or a range of them, does. */
const anyClock = /\b(?:across|other|different|multiple|several|many|various|disparate|all|any|regardless of|\d+)\s+(?:\w+\s+){0,2}time ?zones?\b|\byour (?:current )?(?:location|time ?zone)\b/i, oneClock = /\b(?:gmt|utc|cet|est|pst)\b|\b(?:us|u\.s\.|usa|uk|eu|european?|americas?|american|asian?|african?|latam|emea|apac|eastern|pacific|central)\b[^.]{0,25}\btime ?zones?\b|\btime ?zones?\b[^.]{0,20}\b(?:in|of|between|within) (?:the )?(?:[A-Z]{2}|\w+a\b)/i;
const home = /\b(?:e-verify|401\(?k)/i;
const limitsTo = (s: string) => lives.test(s) || people.test(s) || (only.test(s) && !hirePay.test(s)) || (clocks.test(s) && (oneClock.test(s) || !anyClock.test(s)));
/** Plain statements that the role itself is open to the whole world, where the label is only "Remote". */
const stated = /\b(?:(?:from|in|within) any country(?: in the world)?|work(?:ing)? (?:remotely )?from anywhere in the world|(?:is|are) (?:a |an )?(?:fully |100% |completely )?(?:globally|worldwide) remote|remote\W{1,4}worldwide|remote (?:role|position|job)?,? ?(?:open )?(?:worldwide|anywhere in the world)|open to (?:candidates|applicants|people) (?:worldwide|globally|anywhere in the world|from any country|from anywhere in the world))\b/i;
/** "Work from anywhere in the world for four weeks a year" is a holiday, not an address. */
const perk = /\b(?:weeks?|days?|months?|per year|a year|each year|annually|perk|sabbatical)\b/i;

/** The regions a remote role is open to, as bits. `named` tells which parts of a label name a country or town. */
export function reachOf(label: string | null | undefined, named: (part: string) => boolean, text: string, title = ""): number {
  const all = (label ?? "").trim();
  if (all.length > 500 || refused.test(all)) return 0;
  const sentences = [title, ...text.split(/\n|\s[*•·]\s?|(?<=[.!?;])\s+/)], limiting = sentences.filter(limitsTo);
  let open = 0, narrower = false;
  for (const part of all.split(/[;\n•·&|/]|\s+(?:or|and)\s+|,\s*(?=remote\b)/i).map((p) => p.trim()).filter(Boolean)) {
    // "Europe, France, Paris" is an address. "UK; Europe" is a choice.
    if (named(part)) { narrower = true; continue; }
    // So is "Remote, Global; Remote, Ukraine".
    if (world.test(part) && /\bremote\b/i.test(part) && placeless(part) && !limiting.length && text) open |= WORLD;
    const found = regions.filter(([r]) => r.test(part));
    // One that repeats the region limits nothing: "must be based in EMEA".
    for (const [r, bits] of found) if (limiting.every((s) => r.test(s))) open |= bits;
    if (found.length) narrower = true;
  }
  // A bare "Remote" beside American benefits is an American job, whatever the text says about the world.
  if (!narrower && placeless(all) && !limiting.length && (world.test(all) ? !!text : !home.test(text) && sentences.some((s) => stated.test(s) && !perk.test(s)))) open |= WORLD;
  return open;
}
