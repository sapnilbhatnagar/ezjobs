import { expect, it } from "vitest";
import { saidOf, SAID_SHIFT, toldOf, TOLD_SHIFT } from "./jobLight.ts";
import { STAGES, startupSays, startupStage } from "./startups.ts";

const stage = (text: string) => STAGES[startupSays(text)] || startupSays(text);

it("believes an employer that calls itself a startup or names its round", () => {
  expect(startupSays("Orbit is a fast-growing AI startup in London.")).toBe(1);
  expect(startupSays("Real ownership in a high-growth startup")).toBe(1);
  expect(startupSays("Wir sind ein junges Start-up aus Berlin.")).toBe(1);
  expect(stage("We raised a $40M Series B in 2026, led by Example Ventures.")).toBe("Series B");
  expect(stage("Orbit is a seed-stage company with 12 people.")).toBe("Seed");
  expect(stage("We are a Series E company.")).toBe("Series D or later");
});
it("leaves out wishes, customers, the past and rounds still to come", () => {
  for (const text of ["5+ years of experience at a high-growth startup.", "Trusted by millions, from startups to large companies.", "You enjoy a fast-paced startup environment.",
    "We began life as a bootstrapped startup.", "We are pre-Series A.", "You have helped a Series B company grow.", "Supports commissioning and start-up of the new line."]) expect(startupSays(text), text).toBe(0);
});
it("needs more than a stray advert, and takes the latest round", () => {
  expect(startupStage([1, 0, 0, 0])).toBe(1);
  expect(startupStage([1, ...Array(20).fill(0)])).toBe(0);
  expect(startupStage([4, 5, 5, 1])).toBe(5);
  expect(startupStage([])).toBe(0);
});
it("keeps the mark apart from the technology words", () => {
  const flags = (4 << TOLD_SHIFT) | (3 << SAID_SHIFT);
  expect([toldOf(flags), saidOf(flags), saidOf(4 << TOLD_SHIFT)]).toEqual([3, 2, undefined]);
});
