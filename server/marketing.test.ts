import { expect, it } from "vitest";
import { socialDraft, validateDraft } from "./marketing";
import { composer, publicLink } from "../shared/marketing";

const today=new Date("2026-12-21T06:12:00Z");
const report={checked:[],problems:[],total:1000,received:0,added:0,removed:0,topics:[
  {term:"remote engineering jobs",count:150,employers:67,path:"/jobs/remote/engineering"},
]};
it("makes one dated draft from the verified topic and leaves the queue alone without inventory",()=>{
  const [draft]=socialDraft(report,today);
  expect(draft.id).toBe("collection-2026-12-21");
  expect(draft.body).toContain("150 listings across 67 employers");
  expect(draft.body).toContain("21 December 2026");
  expect(draft.visual?.value).toBe("150");
  expect(draft.evidence).toBe("https://www.ezjobs.company/jobs/remote/engineering");
  expect(()=>validateDraft(draft)).not.toThrow();
  expect(socialDraft({...report,topics:[]},today)).toEqual([]);
});
it("keeps text and special characters inside the reviewed Reddit composer",()=>{
  const post={...socialDraft(report,today)[0],title:"Can I work abroad?",body:"Hi & welcome\n#123",channel:"Reddit" as const,destination:"https://www.reddit.com/r/SideProject/submit/"};
  const url=new URL(composer(post));
  expect(url.searchParams.get("text")).toBe(post.body);
  expect(url.searchParams.get("title")).toBe(post.title);
  expect(()=>validateDraft({...post,destination:"https://www.reddit.com.evil.org/r/SideProject/submit/"})).toThrow();
  expect(publicLink("javascript:alert(1)")).toBe(false);
  expect(publicLink("https://test:auth@fake.org")).toBe(false);
});
