import "dotenv/config";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import connectDB, { getClient } from "./index.js";

const migrationPath = fileURLToPath(
  new URL("./migrations/20261129_phase5.sql", import.meta.url)
);

async function migrate() {
  await connectDB();
  const sql = await readFile(migrationPath, "utf8");
  const client = await getClient();

  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("Phase 5 database migration applied successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

migrate().catch((error) => {
  console.error("Phase 5 database migration failed:", error);
  process.exitCode = 1;
});
