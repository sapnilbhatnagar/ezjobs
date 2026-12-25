import { describe, expect, it } from "vitest";
import { guideContent } from "./guideContent.ts";

describe("guide source and section links", () => {
  it("retains existing fragments and the numbering of untitled anchors", () => {
    const source = '<h2 id="salary">Pay &amp; stability</h2><h2>Next <em>step</em></h2><h2>Last</h2>';
    const guide = guideContent(source);
    expect(guide.sections).toEqual([
      { id: "salary", label: "Pay & stability" },
      { id: "section-1", label: "Next step" },
      { id: "section-2", label: "Last" },
    ]);
    expect(guide.body).toContain('<h2 id="section-1">Next <em>step</em></h2>');
    expect(guideContent(guide.body).sections).toEqual(guide.sections);
  });

  it("gives each visible answer an address without replacing the question or article text", () => {
    const faq = '<div class="faq"><details><summary>Who?</summary><p>People.</p></details><details class="q"><summary>Where?</summary><p>London.</p></details></div>';
    const { body } = guideContent(faq);
    expect(body).toContain('id="faq"');
    expect(body).toContain('id="question-1"><summary>Who?</summary>');
    expect(body).toContain('id="question-2"><summary>Where?</summary>');
    expect(body.replace(/ id="[^"]+"/g, "")).toEqual(faq);
  });

  it("attributes linked documents and role names once, excluding generic homepages and controls", () => {
    const content = guideContent(`
      <p class="guide-standfirst">Follow <b>one</b> role.</p>
      <a href="https://example.org/">A site</a>
      <a href="https://example.org/research">Research</a>
      <a href="https://example.org/research">Read it again</a>
      <a href="/jobs/role/architect"><em>Architect</em></a>
      <a href="/jobs/role/architect">See listings</a><a href="/jobs">Directory</a>
      <a href="https://example.org/other"><img src="/logo.png"></a>`);
    expect(content.intro).toEqual("Follow one role.");
    expect(content.citations).toEqual(["https://example.org/research"]);
    expect([...content.roles]).toEqual([["/jobs/role/architect", "Architect"]]);
  });
});
