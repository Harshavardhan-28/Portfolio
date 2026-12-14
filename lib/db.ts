import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { attachDatabasePool } from "@vercel/functions";

// Postgres client for server code (server components, route handlers, server
// actions). Follows Neon's recommendation for Next.js on Vercel Fluid compute:
// node-postgres over TCP with a pool on the pooled DATABASE_URL, and
// attachDatabasePool so idle connections are released before the function
// suspends (a no-op outside Vercel). Pages are statically generated, so most
// reads happen once, during `next build` or an on-demand revalidation.

const globalForDb = globalThis as unknown as { __pgPool?: Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({
    // pg already treats sslmode=require as verify-full; say so explicitly to
    // keep its deprecation warning out of build logs.
    connectionString: url.replace(/sslmode=require\b/, "sslmode=verify-full"),
    max: 5,
    idleTimeoutMillis: 5_000,
    // Let short-lived processes (build workers, scripts) exit when idle.
    allowExitOnIdle: true,
  });
  attachDatabasePool(pool);
  return pool;
}

/** One pool per process (reused across dev hot reloads). Created on first use. */
function pool() {
  globalForDb.__pgPool ??= createPool();
  return globalForDb.__pgPool;
}

export async function query<T extends QueryResultRow>(text: string, params?: unknown[]): Promise<T[]> {
  const res = await pool().query<T>(text, params);
  return res.rows;
}

/** A query function bound to one connection, as passed to transaction() callbacks. */
export type Tx = <T extends QueryResultRow>(text: string, params?: unknown[]) => Promise<T[]>;

/**
 * Runs `fn` inside BEGIN/COMMIT on a single pooled connection; any throw rolls
 * back and re-throws. Use it for multi-statement writes (reorders, renames,
 * deletes) so they apply all-or-nothing.
 */
export async function transaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
  const client: PoolClient = await pool().connect();
  const tx: Tx = async (text, params) => (await client.query(text, params)).rows;
  try {
    await client.query("begin");
    const result = await fn(tx);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
