import { generateKeyPairSync, sign } from "node:crypto";
import { expect, it } from "vitest";
import { authenticateScan, draftReplies } from "./redditAgent";
import { validateDraft } from "./marketing";
import { invitations, collect } from "../scripts/seo/reddit-agent.ts";
import type { Review } from "../shared/marketing";

const at = Date.parse("2026-12-21T08:00:00Z");
const path = "/r/SideProject/comments/abcde1/share_your_project_for_feedback/";
const scan = {at, feeds:1, total:1, matches:[{path,published:at}]};
const { publicKey,privateKey } = generateKeyPairSync("ed25519");
function signed(input: unknown) {
  const payload = JSON.stringify(input);
  return [payload,sign(null,Buffer.from("ezjobs-reddit-v1\n"+payload),privateKey).toString("base64url")] as const;
}
it("extracts only fresh invitation links and drops tracking parameters, duplicates and irrelevant posts",()=>{
  const entry = (url:string) => '<entry><published>2026-12-21T07:00:00Z</published><link href="https://www.google.com/url?sa=t&amp;url='+encodeURIComponent(url)+'&amp;ct=ga"/></entry>';
  const link="https://www.reddit.com"+path;
  const feed="<feed>"+entry(link+"?user=xy")+entry(link)+entry(link.replace("reddit.com","reddit.com.bad.org"))+
    entry(link.replace("share_your_project","how_to_share_your_project"))+entry(link+"comment/")+"</feed>";
  expect(collect(invitations(feed,at),at)).toEqual([{path,published:at-3600000}]);
  expect(invitations(feed,at+8*86400000)).toEqual([]);
  expect(()=>invitations("<html/>",at)).toThrow();
});
it("requires a recent signed report with permitted destinations",()=>{
  const [payload,signature] = signed(scan);
  expect(authenticateScan(payload,signature,at,publicKey)).toEqual(scan);
  expect(authenticateScan(payload,signature,at)).toBeNull();
  expect(authenticateScan(payload+" ",signature,at,publicKey)).toBeNull();
  expect(authenticateScan(payload,signature,at+301000,publicKey)).toBeNull();
  expect(authenticateScan(...signed({...scan,matches:[{path:"https://other.org/",published:at}]}),at,publicKey)).toBeNull();
});
it("limits repeated invitations and never imports author copy or links into drafts",()=>{
  const {drafts} = draftReplies(scan,{days:[],items:[]});
  expect(drafts).toHaveLength(1);
  validateDraft(drafts[0]);
  expect(drafts[0].id).toBe("thread-abcde1");
  expect(drafts[0].body).toContain("I’m building EzJobs");
  expect(drafts[0].body).not.toContain("http");
  const prior = {...drafts[0],status:"skipped",created:new Date(at).toISOString()} as Review;
  expect(draftReplies(scan,{days:[],items:[prior]}).drafts).toEqual([]);
  expect(draftReplies(scan,{days:[],items:[{...prior,id:"thread-abcde2"}]}).drafts).toEqual([]);
});
