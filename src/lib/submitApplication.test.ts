import { afterEach, expect, it, vi } from "vitest";
import type { ApplicationForm } from "../../shared/applicationForm";
import { submitApplication } from "./submitApplication";
import { contactDetails } from "./cv";
const form: ApplicationForm = {
  id: 42, title:"Developer", employer:"Test", url:"https://demo.recruitee.com/o/open", phone:"required",
  questions:[{ id:12, label:"Available?", kind:"boolean", required:true }],
};
const contact = contactDetails("Curriculum Vitae\nJo Example\njo@example.invalid\n+44 7700 900123");
const cv = new File(["test"], "cv.pdf");
function setup() {
  const store = new Map();
  vi.stubGlobal("localStorage", {setItem:store.set.bind(store), getItem:store.get.bind(store), removeItem:store.delete.bind(store)});
  vi.stubGlobal("navigator", {locks:{request: (_: string, options: unknown, fn: Function) => fn(true)}});
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const answers = new FormData();
  answers.set("12","false");
  const submit = (latest: ApplicationForm | null = form) => submitApplication(form, contact, cv, answers,"guest",async () => latest);
  return {fetch, answers, submit, store};
}
afterEach(() => vi.unstubAllGlobals());
it("requires explicit answers, a CV and a second identical role check",async () => {
  const {fetch, submit, answers} = setup();
  expect(await submit(null)).toBe("unavailable");
  expect(await submit({...form, id:3})).toBe("unavailable");
  answers.delete("12");
  expect(await submit()).toBe("unavailable");
  expect(fetch).not.toHaveBeenCalled();
});
it("sends the edited fields once and never stores contact data",async () => {
  const {fetch, submit,store} = setup();
  fetch.mockResolvedValue(new Response(null, {status:201}));
  expect(await submit()).toBe("sent");
  expect(await submit()).toBe("previous");
  expect(fetch).toHaveBeenCalledTimes(1);
  const [, init] = fetch.mock.calls[0];
  expect(init).toMatchObject({redirect:"error", credentials:"omit", method:"POST", referrerPolicy:"no-referrer"});
  expect(Object.fromEntries(init.body)).toEqual({
    "candidate[name]":"Jo Example","candidate[email]":"jo@example.invalid","candidate[phone]":"+44 7700 900123",
    "candidate[cv]":cv, "candidate[open_question_answers_attributes][0][open_question_id]":"12",
    "candidate[open_question_answers_attributes][0][flag]":"false",
  });
  expect([...store]).toEqual([["ezjobs.submission.guest.42","accepted"]]);
});
it("does not assume success or retry on a timeout or HTTP 200",async () => {
  for (const response of [null, new Response("not a receipt")]) {
    const {fetch, submit} = setup();
    if (response) fetch.mockResolvedValue(response);
    else fetch.mockRejectedValue(new Error("timeout"));
    expect(await submit()).toBe("unconfirmed");
    expect(await submit()).toBe("previous");
    expect(fetch).toHaveBeenCalledTimes(1);
  }
});
