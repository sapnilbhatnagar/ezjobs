// Private input only. Never commit prospective outreach or admin decisions.
import { readFile } from "node:fs/promises";
import { propose } from "../../server/marketing.ts";
import { serviceRpc } from "../../server/serviceRpc.ts";
import type { Marketing } from "../../shared/marketing.ts";

const [command,path] = process.argv.slice(2);
if (command === "list") {
  const {items,days} = await serviceRpc<Marketing>("ezjobs_marketing_list",{});
  console.log(JSON.stringify({days:days.slice(0,2),items:items.map(({id,status,target,title,channel,result}) =>
    ({id,status,target,title,channel,result}))},null,2));
} else if (command === "queue" && path) {
  const items=JSON.parse(await readFile(path,"utf8"));
  if (!Array.isArray(items) || !items.length || items.length>8) throw Error("Expected 1 to 8 suggestions");
  console.log("New suggestions",await propose(items));
} else throw Error("Use list or queue <private JSON file>");
