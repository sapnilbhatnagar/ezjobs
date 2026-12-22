import { describe, expect, it } from "vitest";
import { agrees, labelsOf, linkedSite, recordedSite, registered } from "./sites.ts";

describe("an employer's own site", () => {
  it("reduces a host to the part one organisation registers", () => {
    expect(["careers.example.co.uk", "www.example.com", "example.de", "jobs.example.com.au", "a.b.gov.uk"].map(registered)).toEqual(["example.co.uk", "example.com", "example.de", "example.com.au", "b.gov.uk"]);
  });
  it.each([
    ["turnerandtownsend.com", "Turner & Townsend", 3], ["sherwin-williams.com", "Sherwin-Williams", 3], ["sainsburys.co.uk", "Sainsbury's", 3], ["order.co", "Order.co", 3],
    ["bosch.com", "Bosch Group", 3], ["precisdigital.com", "Precis", 2], ["isginc.com", "ISG", 2], ["mhi.com", "Mitsubishi Heavy Industries", 2], ["wtwco.com", "WTW", 2], ["suffolk.gov.uk", "Suffolk County Council", 2],
    ["northeast.aaa.com", "AAA Northeast", 2], ["example.com", "Acme", 0], ["wspspolem.com.pl", "WSP", 0], ["cloud.com", "PEX", 0], ["cotton.com", "Cottonwood Health", 0],
  ])("%s for %s scores %i", (site, name, fit) => expect(agrees(site, name)).toBe(fit));
  it("takes the linked site that carries the name, not the hiring system, a social network or a partner", () => {
    const html = '<a href="https://www.linkedin.com/company/acme"></a><a href="https://partner.example.org"></a><a href="https:\\/\\/www.acme.fr\\/about"></a><img src="https://cdn.teamtailor-cdn.com/x.png">';
    expect(linkedSite(html, "Acme")).toBe("acme.fr");
    expect(linkedSite(html, "Newground")).toBe("");
  });
  const row = (site: string, land: string, staff = "") => ({ name: { value: "" }, site: { value: "https://www." + site + "/" }, land: { value: land }, ...(staff ? { staff: { value: staff } } : {}) });
  it("trusts a recorded site when the organisation hires there, is large, or alone owns the exact address", () => {
    const us = (name: string, ...rows: ReturnType<typeof row>[]) => recordedSite(rows, { name, lands: ["US"] });
    expect(us("PEX", row("pex.ps", "PS"))).toBe("");
    expect(us("PEX", row("pex.com", "US"))).toBe("pex.com");
    expect(us("Ricoh", row("ricoh.com", "JP"), row("jp.ricoh.com", "JP"))).toBe("ricoh.com");
    expect(us("Texas Instruments", row("ti.com", "US", "31000"))).toBe("ti.com");
    expect(us("Canon", row("global.canon", "JP", "165547"))).toBe("global.canon");
    expect(us("Tiny Island", row("ti.com", "US", "31"))).toBe("");
  });
  it("leaves another country's address, and extra words nobody vouched for", () => {
    expect(recordedSite([row("mod.gov.rw", "RW", "30000")], { name: "Ministry of Defence", lands: ["GB"] })).toBe("");
    expect(recordedSite([row("swm.de", "DE", "9000")], { name: "SWM International", lands: ["US", "FR"] })).toBe("");
    expect(recordedSite([row("majescoent.com", "US")], { name: "Majesco", lands: ["US"] })).toBe("");
    expect(agrees("majescoent.com", "Majesco")).toBe(1);
    expect(linkedSite('<a href="https://www.powellind.com/">', "Powell")).toBe("powellind.com");
  });
  it("leaves a name that several colleges in one country share", () => {
    expect(recordedSite([row("bethelu.edu", "US"), row("betheluniversity.edu", "US")], { name: "Bethel University", lands: ["US"] })).toBe("betheluniversity.edu");
    expect(recordedSite([row("saintmarys.edu", "US"), row("stmarys-ca.edu", "US")], { name: "Saint Mary's College", lands: ["US"] })).toBe("");
  });
  it("leaves initials that several organisations share", () => {
    expect(recordedSite([row("saic.com", "US"), row("saic.edu", "US", "1047")], { name: "SAIC", lands: ["US"] })).toBe("");
    expect(recordedSite([row("bdo.com.ph", "PH", "4048"), row("bdo.com.au", "AU")], { name: "BDO USA", lands: ["US"] })).toBe("");
    expect(recordedSite([row("rtsinc.org", "US")], { name: "RTS", lands: ["US"] })).toBe("");
    expect(recordedSite([row("wtwco.com", "GB", "46000")], { name: "WTW", lands: ["US"] })).toBe("wtwco.com");
    expect(labelsOf("SI Group").bases).toEqual(["SI Group"]);
  });
  it("asks for the names an organisation may be recorded under", () => {
    expect(labelsOf("ASSA ABLOY").bases).toContain("Assa Abloy");
    expect(labelsOf("First Solar (US)").bases).toContain("First Solar");
    expect(labelsOf("CBRE").more).toEqual(expect.arrayContaining(["CBRE Group", "The CBRE"]));
  });
});
