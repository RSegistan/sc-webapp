import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool as PostgresPool } from "pg";
import { getDatabaseEnv } from "../env";

let database: PgDatabase<PgQueryResultHKT> | undefined;
let pool: NeonPool | PostgresPool | undefined;

export function getDb() {
  if (database) return database;

  const { DATABASE_URL: connectionString, DATABASE_DRIVER } = getDatabaseEnv();

  if (DATABASE_DRIVER === "pg") {
    const client = new PostgresPool({ connectionString, max: 5, allowExitOnIdle: true });
    pool = client;
    database = drizzlePostgres(client);
  } else {
    const client = new NeonPool({ connectionString, max: 5 });
    pool = client;
    database = drizzleNeon(client);
  }

  return database;
}

export async function closeDb() {
  await pool?.end();
  database = undefined;
  pool = undefined;
}
