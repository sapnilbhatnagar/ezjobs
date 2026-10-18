// Provider-shape regressions adapted from NextMove.
import { describe, expect, it } from "vitest";
import { ashbyLocations, ashbyWorkplace, stripHtml } from "./atsAdapters";

describe("stripHtml", () => {
  it("strips plain HTML tags", () => {
    expect(stripHtml("<p>Hello <strong>world</strong></p>")).toBe(
      "Hello world",
    );
  });

  it("strips entity-escaped tags (Greenhouse double-encodes its content)", () => {
    // Greenhouse returns content with the tags themselves escaped. The old
    // order (strip tags, then decode) left this markup fully intact.
    const raw =
      "&lt;div class=&quot;content-intro&quot;&gt;&lt;span&gt;Own the payments roadmap&lt;/span&gt;&lt;/div&gt;";
    const out = stripHtml(raw) ?? "";
    expect(out).toBe("Own the payments roadmap");
    for (const junk of ["<", ">", "div", "span", "class", "quot"]) {
      expect(out.toLowerCase()).not.toContain(junk);
    }
  });

  it("decodes real entities and collapses whitespace", () => {
    expect(stripHtml("Research &amp;   analysis&nbsp;team")).toBe(
      "Research & analysis team",
    );
  });

  it("returns null for empty input", () => {
    expect(stripHtml(null)).toBeNull();
    expect(stripHtml("")).toBeNull();
  });
});

describe("ashby locations", () => {
  // Exported for this: the shapes below are lifted from live boards, and the
  // rule they encode (a role is open to every city it names, not just the
  // first) was wrong in production and dropped real roles.
  it("keeps every city a role is open to", () => {
    expect(
      ashbyLocations({
        location: "Amsterdam",
        secondaryLocations: [
          {
            location: "London",
            address: { postalAddress: { addressLocality: "London" } },
          },
        ],
      }),
    ).toBe("Amsterdam; London");
  });

  it("leaves a single-office role exactly as it was", () => {
    expect(ashbyLocations({ location: "London", secondaryLocations: [] })).toBe(
      "London",
    );
  });

  it("does not repeat a city listed as both primary and secondary", () => {
    expect(
      ashbyLocations({
        location: "London",
        secondaryLocations: [{ location: "London" }, { location: "Berlin" }],
      }),
    ).toBe("London; Berlin");
  });

  it("survives the shapes a board can actually send", () => {
    expect(ashbyLocations({})).toBeNull();
    expect(
      ashbyLocations({ location: null, secondaryLocations: null }),
    ).toBeNull();
    expect(
      ashbyLocations({ location: "London", secondaryLocations: [{}] }),
    ).toBe("London");
  });
});

describe("ashby workplace", () => {
  it("reads the board's own word for it", () => {
    expect(ashbyWorkplace({ workplaceType: "Hybrid" })).toBe("Hybrid");
    expect(ashbyWorkplace({ workplaceType: "OnSite" })).toBe("OnSite");
  });

  it("falls back to the remote flag when the field is absent", () => {
    expect(ashbyWorkplace({ isRemote: true })).toBe("remote");
    expect(ashbyWorkplace({ isRemote: false })).toBeNull();
    expect(ashbyWorkplace({})).toBeNull();
  });
});
