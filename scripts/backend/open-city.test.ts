import { expect, it } from "vitest";
import { cityBoards, type Board } from "./open-city.ts";

const cambridge = { office_id: "", city_id: "cambridge", name: "Cambridge", country: "United Kingdom", country_code: "GB", enabled: true, lat: 52.2, lng: 0.12 };
const board = (id: string, labels: Record<string, number>): Board => ({ id, company: id, name: id, cities: [], labels });

it("links only employers whose own wording settles the country", () => {
  const { sure, doubt } = cityBoards(cambridge, [
    board("uk", { "Cambridge, UK": 3, "Leeds, UK": 2 }), board("shared", { Cambridge: 2, "London, United Kingdom": 1 }),
    board("us", { "Cambridge, MA": 9 }), board("mixed", { Cambridge: 1, "Boston, United States": 4 }), board("swiss", { "Lausanne; Cambridge": 1 }),
  ]);
  expect(sure.map((s) => [s.board.id, s.roles])).toEqual([["uk", 3], ["shared", 2]]);
  expect(doubt.map((d) => d.board)).toEqual(["mixed", "swiss"]);
});
