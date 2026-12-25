import { describe, expect, it } from "vitest";
import { boardPlaces, cities, placesOf } from "./jobPlaces.ts";

const none = boardPlaces([]);
const show = (label: string | null, stated?: string | null, board = none) =>
  placesOf(label, stated, board).map((s) => (s.city < 0 ? s.country + (s.region ? "-" + s.region : "") : cities[s.country][s.city][0]));
describe("places named by an employer's label", () => {
  it.each([
    ["London", null, ["london"]], ["London, UK", null, ["london"]], ["London, England, United Kingdom", null, ["london"]],
    ["Greater London (Hybrid)", null, ["london"]], ["London UK", null, ["london"]], ["Remote - UK", null, ["GB"]],
    ["United Kingdom; Ireland", null, ["GB", "IE"]], ["Dublin", "IE", ["dublin"]], ["Dublin, OH", null, ["dublin-oh"]], ["Dublin, Ireland", null, ["dublin"]],
    ["München, Deutschland", null, ["munich"]], ["Berlin, DE", null, ["berlin"]], ["Wilmington, DE", null, ["wilmington-de"]], ["Frankfurt am Main", null, ["frankfurt"]],
    ["Berlin, Hamburg, München", null, ["berlin", "hamburg", "munich"]], ["Amsterdam, Netherlands", null, ["amsterdam"]], ["Den Haag", null, ["the-hague"]],
    ["Austin, TX, United States", "US", ["austin"]], ["Austin TX", null, ["austin"]], ["US-TX-Austin", null, ["austin"]], ["New York, NY", null, ["new-york"]],
    ["New York, New York, United States", null, ["new-york"]], ["New York City", null, ["new-york"]], ["San Francisco, CA or New York, NY", null, ["san-francisco", "new-york"]],
    ["Remote (United States)", null, ["US"]], ["Remote, US", null, ["US"]], ["Texas, United States", null, ["US-TX"]], ["Portland, ME", null, ["portland-me"]],
    ["Cambridge, MA", null, ["cambridge"]], ["Cambridge, UK", null, ["cambridge"]], ["Toronto, Canada", null, ["toronto"]], ["Bengaluru, India", null, ["bengaluru"]],
    ["Remote", null, []], ["EMEA", null, []], ["Anywhere in Europe", null, []], ["Remote, excluding Germany", null, []], ["Paris, France", null, ["paris"]],
    ["Paris, TX", null, ["paris"]], ["Vancouver, BC, Canada", null, ["vancouver"]], ["Sydney, New South Wales", null, ["sydney"]], ["Leeds / Remote", null, ["leeds"]],
    ["Washington, DC", null, ["washington-dc"]], ["Luxembourg", null, ["luxembourg"]], ["Barcelona", null, ["barcelona"]], ["Atlanta, Georgia, United States", null, ["atlanta"]],
    ["London, Ontario, Canada", null, ["london"]], ["Birmingham, AL", null, ["birmingham"]], ["Remote - California", null, ["US-CA"]], ["Homeoffice", "DE", ["DE"]], [null, "NL", ["NL"]],
    ["Winterthur, Zurich, CH", "CH", ["winterthur"]], ["Washington, D.C., San Francisco, CA or Colorado Springs, CO", null, ["washington-dc", "san-francisco", "colorado-springs"]],
    ["Berlin, Hamburg, Munich, Germany", null, ["berlin", "hamburg", "munich"]], ["Fort Washington, PA, US, 19034", "US", ["US-PA"]],
  ] as [string | null, string | null, string[]][])("%s (%s)", (label, stated, expected) => {
    expect(show(label, stated)).toEqual(expected);
  });
  it.each([
    ["Toronto, ON", null, ["CA:toronto"]], ["Bangalore, Karnataka, India", null, ["IN:bengaluru"]], ["Gurugram, India", null, ["IN:delhi-ncr"]], ["Remote - India", null, ["IN"]], ["Ontario, Canada", null, ["CA"]],
    ["Montréal, Québec, Canada | Montreal, Quebec", null, ["CA:montreal"]], ["Singapore, Singapore", null, ["SG:singapore"]], ["Dubai", null, ["AE:dubai"]], ["Vietnam", null, ["VN"]], ["Belgrade, Serbia", null, ["RS:belgrade"]],
    ["Hong Kong; Malaysia", null, ["HK:hong-kong", "MY"]], ["Berlin; Toronto", null, ["DE:berlin", "CA:toronto"]], ["Lagos, Nigeria", null, ["NG:lagos"]], ["Head Office", "KE", ["KE"]], ["Perth, WA", null, ["AU:perth"]],
    // One name, several countries, and nothing that decides. Small American towns are never moved abroad.
    ["León", null, []], ["Vancouver", null, []], ["Vancouver, WA", null, ["US:vancouver"]], ["Delhi, NY", null, ["US"]], ["Lima, OH", null, ["US:lima"]], ["Bloomington, IN", null, ["US:bloomington-in"]], ["Melbourne, FL", null, ["US:melbourne"]], ["Melbourne", null, ["AU:melbourne"]],
    ["Santa Fe, New Mexico", null, ["US:santa-fe"]], ["Georgia", null, []], ["Remote, excluding India", null, []],
  ] as [string, string | null, string[]][])("reads %s (%s) anywhere in the world", (label, stated, expected) => {
    expect(placesOf(label, stated, none).map((s) => s.country + (s.city < 0 ? "" : ":" + cities[s.country][s.city][0]))).toEqual(expected);
  });
  it("settles a shared name from the rest of the board", () => {
    expect(boardPlaces(["constructor, x"]).likely.size).toBe(0);
    for (const label of ["London, ON", "London, On", "London, Ontario"])
      expect(placesOf(label, null, boardPlaces([label, "London, UK"]))).toMatchObject([{ country: "CA" }]);
    expect(placesOf("London, on-site", null, none)).toMatchObject([{ country: "GB" }]);
    expect(show("Cambridge")).toEqual([]);
    expect(placesOf("Cambridge", null, boardPlaces(["London, United Kingdom", "Cambridge"]))[0].country).toBe("GB");
    expect(placesOf("Cambridge", null, boardPlaces(["Boston, MA, United States"]))[0].country).toBe("US");
    expect(placesOf("Cambridge", null, boardPlaces(["London, United Kingdom", "Boston, MA, United States"]))).toEqual([]);
  });
  const read = (label: string, stated: string | null, others: string[]) =>
    placesOf(label, stated, boardPlaces([label, ...others])).map((s) => s.country + (s.city < 0 ? (s.region ? "-" + s.region : "") : ":" + cities[s.country][s.city][0]));
  const american = ["Austin, TX", "Remote, United States"], indian = ["Mumbai, India"], canadian = ["Montreal, QC, Canada"], german = ["Berlin, Germany"];
  it.each([
    // The last code is the country and the one before it a region, whatever else it stands for.
    ["Stuttgart, BW, DE", null, [], ["DE:stuttgart"]], ["Chennai, TN, IN, 600001", null, american, ["IN:chennai"]], ["Oradea, BH, RO", "RO", [], ["RO:oradea"]], ["Toronto, ON, CA", null, american, ["CA:toronto"]],
    ["Cambridge, Ontario, CA", null, american, ["CA:cambridge"]], ["Wageningen, GE, NL", "NL", [], ["NL:wageningen"]], ["Siena, SI, IT", null, [], ["IT:siena"]], ["Tel Aviv, IL", null, american, ["IL:tel-aviv"]],
    // A province, an American state and a country can share one code.
    ["Saskatoon, SK", null, [], ["CA:saskatoon"]], ["Bratislava, SK", null, [], ["SK:bratislava"]], ["St. John's, NL", null, [], ["CA:st-john-s"]], ["Breda, NL", null, [], ["NL:breda"]], ["Gander, NL", null, canadian, ["CA"]], ["Kleindorp, NL", null, [], ["NL"]],
    ["Pune, IN", null, american, ["IN:pune"]], ["Smallville, IN", null, american, ["US-IN"]], ["Smallville, IN", null, indian, ["IN"]], ["Columbus, IN", null, american, ["US:columbus-in"]], ["Kleinstadt, DE", null, german, ["DE"]], ["Newark, DE", null, american, ["US:newark-de"]],
    ["Toronto, Ontario", null, american, ["CA:toronto"]], ["Ontario, CA", null, american, ["US:ontario"]], ["Ontario, California", null, american, ["US:ontario"]],
    // American towns named after countries, and lists of states.
    ["Malta, NY", null, american, ["US-NY"]], ["Lebanon, IN", null, american, ["US:lebanon-in"]], ["Lebanon, OH", null, american, ["US:lebanon-oh"]], ["Denmark, WI", "US", american, ["US-WI"]], ["Holland, MI", null, american, ["US:holland"]],
    ["Bowie, MD, Frederick, MD", null, american, ["US:bowie", "US:frederick"]], ["Philadelphia, PA, NJ, DE", null, american, ["US:philadelphia"]], ["191 Riverside St, Portland, ME 04103", null, american, ["US:portland-me"]],
    // Well known cities stay where they are when every other office is in America.
    ["Berlin", null, american, ["DE:berlin"]], ["Paris", null, american, ["FR:paris"]], ["Milan", null, american, ["IT:milan"]], ["Dublin", null, american, ["IE:dublin"]], ["Paris, TX", null, american, ["US:paris"]], ["Boston", null, ["London, United Kingdom"], ["US:boston"]],
    ["Manchester", null, ["London", "New York, NY"], ["GB:manchester"]], ["Manchester", null, american, []], ["Barcelona", null, ["Madrid"], ["ES:barcelona"]], ["Palo Alto", null, ["San Francisco"], ["US:palo-alto"]],
    ["Las Palmas, Canary Islands", null, [], ["ES"]],
  ] as [string, string | null, string[], string[]][])("reads %s (%s) beside %j", (label, stated, others, expected) => {
    expect(read(label, stated, others)).toEqual(expected);
  });
});
