import fs from "node:fs/promises";
import { serviceRpc } from "../../server/sourceWorker.ts";
const data = JSON.parse(
  await fs.readFile("server/londonRegistry.json", "utf8"),
);
console.log(
  JSON.stringify(await serviceRpc("ezjobs_seed_registry", { p_data: data })),
);
