import "./env.js";
import pg from "pg";

const { Pool } = pg;

// Return DATE columns as plain "YYYY-MM-DD" strings instead of JS Date
// objects (the app treats deadlines as opaque date strings, as SQLite did).
pg.types.setTypeParser(pg.types.builtins.DATE, (val) => val);

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Add it to server/.env with your Supabase Postgres connection string."
  );
}

/*
 * Schema + seed data live in impactpath_supabase_setup.sql (run once in the
 * Supabase SQL editor). This module only connects — it does not create or
 * seed tables.
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// Required by node-postgres: an idle client that errors out otherwise crashes
// the whole process (there's no request in flight to catch the rejection).
pool.on("error", (err) => {
  console.error("[db] unexpected error on idle client", err);
});

// SQLite-style "?" placeholders rewritten to Postgres "$1, $2, ...".
function toPgSql(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export async function dbGet(sql, params = [], executor = pool) {
  const { rows } = await executor.query(toPgSql(sql), params);
  return rows[0];
}

export async function dbAll(sql, params = [], executor = pool) {
  const { rows } = await executor.query(toPgSql(sql), params);
  return rows;
}

export async function dbRun(sql, params = [], executor = pool) {
  const { rowCount } = await executor.query(toPgSql(sql), params);
  return { changes: rowCount };
}

// Runs fn(client) inside a transaction. Pass `client` as the `executor` arg
// to dbGet/dbAll/dbRun for queries that must join the same transaction.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function logAudit(userId, action, detail = "") {
  await dbRun("INSERT INTO audit_log (user_id, action, detail) VALUES (?, ?, ?)", [
    userId ?? null,
    action,
    detail,
  ]);
}
