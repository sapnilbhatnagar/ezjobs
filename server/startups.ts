// Which employers are startups, by their own words only: an advert that calls the employer a startup or a scale-up, or
// names the funding round it raised. Written against 7,857 adverts of 578 employers read on 23 December 2026.

/** What one advert says about its employer. 0 nothing, 1 a startup, 2 seed, 3 to 5 Series A to C, 6 Series D or later. */
export type Said = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const STAGES = ["", "", "Seed", "Series A", "Series B", "Series C", "Series D or later"] as const;

const UP = String.raw`(?:start|scale)[- ]?ups?\b`, SOME = String.raw`(?:[\p{L}\d$€£.+&'’()-]+,? ){0,7}?`;
// "Orbit is a fast-growing AI startup", "join an early-stage startup", "real ownership in a high-growth startup".
const calls = new RegExp([
  String.raw`\b(?:we|we both|team|company)?(?:['’]re| are|['’]m| am| is|['’]s) (?:not just |truly |still |now |also )?(?:an?|the|one of (?:the|\p{L}+['’]s)|\p{L}+['’]s) ${SOME}${UP}`,
  String.raw`\b(?:join(?:ing)?|(?:be |being |become |as )?part of|equity in|ownership in|opportunity (?:at|in|with)|role (?:at|in|with)|inside|within|as) (?:an?|our|one of (?:the|\p{L}+['’]s)|\p{L}+['’]s) ${SOME}${UP}`,
  String.raw`^an? ${SOME}${UP},? we\b`, String.raw`[—–:,] one of (?:the|\p{L}+['’]s) ${SOME}${UP}`,
  String.raw`\bwir sind (?:ein\w* )?${SOME}${UP}`, String.raw`\b(?:ist|als|bei|in|teil) (?:ein\w*|unser\w*) ${SOME}${UP}`,
  String.raw`\bnous sommes (?:une? )?${SOME}${UP}`, String.raw`\b(?:est|rejoindre|rejoignez|rejoins|au sein d['’]) ?(?:une? |notre )${SOME}${UP}`,
  String.raw`\b(?:somos|es|siamo|è|é) (?:una |uma |un |um )${SOME}${UP}`, String.raw`\b(?:wij|we) zijn (?:een )?${SOME}${UP}`, String.raw`\b(?:is|bij|binnen) (?:een|onze) ${SOME}${UP}`,
].join("|"), "giu");
// What follows shows that the word describes something else: "a startup environment", "start-up of the new line".
const about = /^(?:['’]s)?[- ]?(?:environments?|experience|mindset|mentality|pace|speed|culture|world|ecosystem|community|scene|studio|clients?|customers?|founders?|background|umgebung|umfeld|kultur|mentalität|atmosph\w+|spirit|energy|feel|vibes?|phases?|procedures?|activit\w+|costs?|programm?e?s?|accelerator|divisions?|units?|infrastructure|teams? to|and commissioning|of (?:the|a|new|our) |(?:for|to) (?:enterprise|fortune|global)|style|like|ministry|or |und Bestands)/i;
// The sentence is about the applicant, about customers, or about long ago.
const wanted = /\b(?:experienced?|background|worked|working at|previous(?:ly)?|prior|ideally|preferabl[ey]|preferred|nice to have|a plus|familiar\w*|track record|years['’]?|history|you(?:['’]ve| have| may| were| know| might)|having|clients?|customers?|helped|help(?:s|ing)? (?:\S+ )?(?:startups|companies)|whether|like a|began|started (?:as|out)|once|used to|formerly|erfahrung\w*|idealerweise|kunden|exp[eé]rience|idéalement|experiencia|esperienza|ervaring|comfortable|teamwork|recruited|hired)\b/i;
// "We raised a $40M Series B", "a Series A company", "our recent Series C led by Accel", "seed-stage startup".
const round = /\b(?:(?:pre-)?seed[- ](?:stage|funded|round|funding|financ\w+)|series[- ]?([a-k])\b)/giu;
const raised = /\b(?:rais(?:ed|ing)|clos(?:ed|ing)|secured|announced|completed|fresh off|led by|backed by|funded|valuation|our|we(?:['’]re| are)|is|as|join(?:ing)?|equity|ownership|role at|now|recent)\b/i;
const goals = /\b(?:approach(?:ing)?|toward|towards|before|prepar\w+|led series|portfolio|investments? in|companies|startups|scaling (?:a|from)|finra|exam\w*|licen[cs]e\w*|via|clinical|test series|lecture)\b/i;

export function startupSays(text: string): Said {
  if (!/(?:start|scale)[- ]?up|\bseries[- ]?[a-k]\b|\bseed[- ]/i.test(text)) return 0;
  let said = 0;
  for (const line of text.split(/\n|(?<=[.!?;•])\s+|\s[*•·]\s/)) {
    const s = line.trim().replace(/\s+/g, " ");
    if (s.length > 900 || !/(?:start|scale)[- ]?up|\bseries[- ]?[a-k]\b|\bseed[- ]/i.test(s)) continue;
    for (const m of s.matchAll(calls)) {
      const several = /ups$/i.test(m[0]) && !/\bone of\b|\p{L}['’]s /iu.test(m[0]);
      if (!several && !about.test(s.slice(m.index + m[0].length).trimStart()) && !wanted.test(s.slice(Math.max(0, m.index - 260), m.index) + m[0])) said = Math.max(said, 1);
    }
    for (const m of s.matchAll(round)) {
      const before = s.slice(Math.max(0, m.index - 260), m.index), near = before.slice(-110) + s.slice(m.index + m[0].length, m.index + m[0].length + 60), after = s.slice(m.index + m[0].length);
      // "Series A or B", "Series B to D companies", "Series B+": a kind of company, not this one.
      if (wanted.test(before) || /\bpre[- ]$/i.test(before) || goals.test(before.slice(-60)) || /^\s?(?:\+|(?:or|to|through|and|-|–)\s?(?:series\s?)?[a-k]?\b(?! (?:led|backed|funding)))/i.test(after) || !raised.test(near)) continue;
      const letter = (m[1] ?? "").toLowerCase();
      said = Math.max(said, !letter ? 2 : letter > "c" ? 6 : letter.charCodeAt(0) - 94);
    }
    if (!said && !wanted.test(s) && (/\bstart-?up equity\b/i.test(s) || /\b(?:our|we(?:['’]re| are) an?|is an?|join an?)\s(?:[\w-]+,? ){0,4}(?:venture|vc)[- ]backed (?:\w+ )?(?:company|business|team)\b/i.test(s))) said = 1;
  }
  return said as Said;
}

/** An employer's stage from what its adverts say, or 0 when too few of them say anything: one in eight, or two in forty. */
export function startupStage(said: Said[]): Said {
  const told = said.filter(Boolean);
  if (!told.length || told.length / said.length < (told.length > 1 ? 0.05 : 0.125)) return 0;
  const staged = told.filter((n) => n > 1).sort((a, b) => b - a);
  // The latest round that more than a stray advert names. Older adverts often still name the one before.
  return staged.find((n) => staged.filter((x) => x === n).length * 5 >= staged.length) ?? 1;
}
