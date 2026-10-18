import { serviceRpc } from "../../server/sourceWorker.ts";
if (!process.env.CRON_SECRET)
  throw Error("Configure the collection secret first.");
console.log(
  JSON.stringify(
    await serviceRpc("ezjobs_schedule_collection", {
      p_url: "https://ezjobs-woad.vercel.app/api/ingest",
      p_token: process.env.CRON_SECRET,
    }),
  ),
);
