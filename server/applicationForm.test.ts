import { afterEach, expect, it, vi } from "vitest";
import { applicationForm } from "./applicationForm";
import { offerUrl } from "../shared/applicationForm";

const url = "https://demo.recruitee.com/o/test";
const role = { source_url: url, status: "open", title: "Analyst" };
const offer = {
  id: 1, slug: "test", title: role.title, status: "published", company_name: "Demo",
  careers_url: url, careers_apply_url: url + "/c/new", options_phone: "required",
  options_cv: "required", options_cover_letter: "optional", location_question_visible: false,
  dynamic_fields: [], open_questions: [{ id: 23, kind: "boolean", required: true, body: "Available?" }],
};
function mock(extra = "", patch = {}) {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({offer: {...offer, ...patch}}))
    .mockResolvedValueOnce(new Response('<form id="offer-application-form">' +
      '<input name="candidate.name"><input name="candidate.email"><input name="candidate.phone"><input name="candidate.cv">' +
      '<input name="candidate.openQuestionAnswers.45.openQuestionId"><legend>Available?</legend>' +
      '<input name="candidate.openQuestionAnswers.45.flag">' + extra + '</form>', { headers: { "Content-Type":"text/html" } }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());
it("authorises only the listed HTTPS tenant and published role, without following redirects", async () => {
  const fetch = mock();
  for (const u of [url + "?utm=1", "https://example.com/o/test", "http://demo.recruitee.com/o/test",
    "https://demo.recruitee.com@evil.test/o/test", url + "/../two", url + "%2Fextra"]) expect(offerUrl(u)).toBeNull();
  expect(await applicationForm({...role, status: "closed"})).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  expect(await applicationForm(role)).toMatchObject({url, id: 1, questions: [{id:23, label:"Available?", required:true}]});
  expect(fetch.mock.calls.map(([u]) => u)).toEqual(["https://demo.recruitee.com/api/offers/test", url + "/c/new"]);
  expect(fetch.mock.calls.every(([, init]) => init.redirect === "error" && !init.headers && !init.body)).toBe(true);
});
it("leaves extra fields and legal agreements on the employer portal", async () => {
  for (const extra of ['<input name="candidate.agreements.0.consent">','<textarea name="cover"></textarea>', '<select name="location"></select>']) {
    mock(extra);
    expect(await applicationForm(role)).toBeNull();
  }
});
it("fails closed on changed titles, closed dates, unsupported questions and timeouts", async () => {
  for (const patch of [{title:"Designer"},{close_at:"2020-01-01"}, {options_cover_letter:"required"},
    {open_questions:[{...offer.open_questions[0], body:"Different question?"}]}, {open_questions:[]}]) {
    mock("", patch);
    expect(await applicationForm(role)).toBeNull();
  }
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("timeout")));
  expect(await applicationForm(role)).toBeNull();
});
