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
    ["León", null, []], ["Vancouver", null, []], ["Vancouver, WA", null, ["US:vancouver"]], ["Delhi, NY", null, []], ["Lima, OH", null, ["US:lima"]], ["Bloomington, IN", null, []], ["Melbourne, FL", null, ["US:melbourne"]], ["Melbourne", null, ["AU:melbourne"]],
    ["Santa Fe, New Mexico", null, ["US:santa-fe"]], ["Georgia", null, []], ["Remote, excluding India", null, []],
  ] as [string, string | null, string[]][])("reads %s (%s) anywhere in the world", (label, stated, expected) => {
    expect(placesOf(label, stated, none).map((s) => s.country + (s.city < 0 ? "" : ":" + cities[s.country][s.city][0]))).toEqual(expected);
  });
  it("settles a shared name from the rest of the board", () => {
    expect(show("Cambridge")).toEqual([]);
    expect(placesOf("Cambridge", null, boardPlaces(["London, United Kingdom", "Cambridge"]))[0].country).toBe("GB");
    expect(placesOf("Cambridge", null, boardPlaces(["Boston, MA, United States"]))[0].country).toBe("US");
    expect(placesOf("Cambridge", null, boardPlaces(["London, United Kingdom", "Boston, MA, United States"]))).toEqual([]);
  });
});
