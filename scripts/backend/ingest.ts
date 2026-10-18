import { ingestBoard } from "../../server/ingestion.ts";
for (const board of ["monzo", "deliveroo"] as const) {
  try {
    console.log(JSON.stringify({ board, ...(await ingestBoard(board)) }));
  } catch (error) {
    console.error(JSON.stringify({ board, error: (error as Error).message }));
    process.exitCode = 1;
  }
}
