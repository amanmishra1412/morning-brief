import { runCsvImport } from "../apps/api/src/scripts/importCsv";

const fileArg = process.argv[2];
if (!fileArg) {
  console.error("Usage: npx tsx scripts/import-csv.ts <path-to-csv-file>");
  process.exit(1);
}

runCsvImport(fileArg).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Import failed: ${message}`);
  process.exit(1);
});

