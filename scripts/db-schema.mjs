// Applies the schema migrations (db/migrations/*.sql, in name order) to the
// Neon branch named by NEON_BRANCH — and nothing else. Unlike
// migrate-to-neon.mjs it never uploads images or writes content rows, so it is
// safe to run against a branch whose content is edited in the dashboard.
//
//   npm run db:schema
//   (= node --env-file=.env.local scripts/db-schema.mjs)
//
// Every migration file is written to be re-runnable. Each file runs in its own
// transaction over the direct (unpooled) connection. Never prints secrets.

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function main() {
  const branch = process.env.NEON_BRANCH;
  if (!branch) {
    throw new Error("NEON_BRANCH is not set. Run with --env-file pointing at the branch's env (e.g. .env.local).");
  }
  console.log(`Neon branch: ${branch}`);
  const dbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL_UNPOOLED (or DATABASE_URL) is not set.");
  if (!process.env.DATABASE_URL_UNPOOLED) console.log("warning: DATABASE_URL_UNPOOLED not set; using the pooled DATABASE_URL");

  const dir = path.join(ROOT, "db/migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const db = new pg.Client({ connectionString: dbUrl.replace(/sslmode=require\b/, "sslmode=verify-full") });
  await db.connect();
  try {
    for (const file of files) {
      const sql = await readFile(path.join(dir, file), "utf8");
      await db.query("begin");
      try {
        await db.query(sql);
        await db.query("commit");
      } catch (err) {
        await db.query("rollback");
        throw new Error(`${file}: ${err?.message ?? err}`);
      }
      console.log(`applied ${file}`);
    }
  } finally {
    await db.end();
  }
  console.log(`done: ${files.length} migration file(s)`);
}

main().catch((err) => {
  console.error(`db-schema failed: ${err?.message ?? err}`);
  process.exit(1);
});
