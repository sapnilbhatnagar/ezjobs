import { expect, it } from "vitest";
import { placeName } from "./placeName";

it("spells out a bare country code and leaves every other label as written", () => {
  expect(placeName("Lyon, fr")).toBe("Lyon, France");
  expect(placeName("Leeds, gb; Cork, ie")).toBe("Leeds, United Kingdom; Cork, Ireland");
  for (const label of ["Austin, TX", "Berlin, DE", "South West, England", "Remote", "Somewhere, qx", ""])
    expect(placeName(label)).toBe(label);
});
