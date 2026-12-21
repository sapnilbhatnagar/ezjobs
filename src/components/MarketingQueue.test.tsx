import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Review } from "../../shared/marketing";
import { Queue } from "./MarketingQueue";

const item: Review = {
  id:"sideproject", created:"2026-12-21T09:00:00Z", revision:0, decided:null, result:null,
  title:"Work patterns", body:"A founder’s draft", status:"pending",channel:"Reddit", target:"r/SideProject",
  destination:"https://www.reddit.com/r/SideProject/submit/", evidence:"https://www.ezjobs.company/",
  reason:"Feedback for the founder", visual:{label:"Sample",caption:"Test only",value:"1",date:"21 Dec"},
};
const render = (items:Review[]) => renderToStaticMarkup(<Queue data={{days:[],items}} update={()=>{}}/>);

it("shows evidence and a graphic before sending any draft to the destination",()=>{
  const html=render([item]);
  expect(html).toContain("Approve and open Reddit");
  expect(html).toContain("Feedback for the founder");
  expect(html).toContain('width="1200" height="750"');
  expect(html).not.toContain("/submit/?");
});
it("keeps previous decisions out of the review queue",()=>{
  const html=render([{...item,status:"approved"},{...item,id:"closed",status:"skipped"}]);
  expect(html).toContain("Review complete");
  expect(html).toContain("Approved · 1");
  expect(html).toContain("History · 1");
  expect(html).not.toContain("A founder’s draft");
});
it("links to the actual thread and requires checking permission before approval",()=>{
  const html=render([{...item,id:"thread-abcdef",destination:"https://www.reddit.com/r/SideProject/comments/abcdef/"}]);
  expect(html).toContain("Read thread");
  expect(html).toContain("This thread is open");
  expect(html).toContain('disabled="" class="marketing-primary"');
});
