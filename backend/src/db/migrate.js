import dotenv from "dotenv";
import pg from "pg";
import { readdir, readFile } from "node:fs/promises";

dotenv.config({ path: "./.env" });

const rawUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;
if (!rawUrl) {
  throw new Error("DATABASE_URL is not defined in environment variables");
}

// Prefer Supabase transaction-mode port (6543) for one-off CLI migrations if session pooler (5432) is saturated
const txUrl = rawUrl.includes(":5432/") ? rawUrl.replace(":5432/", ":6543/") : rawUrl;
const client = new pg.Client({
  connectionString: txUrl,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

try {
  const migrationDirectory = new URL("./migrations/", import.meta.url);
  const migrationFiles = (await readdir(migrationDirectory))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of migrationFiles) {
    const migration = await readFile(new URL(file, migrationDirectory), "utf8");
    await client.query(migration);
    console.log(`Applied database migration: ${file}`);
  }
} catch (error) {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
