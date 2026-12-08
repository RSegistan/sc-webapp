import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { getMigrationEnv } from "./lib/env";

function migrationUrl() {
  const { DATABASE_URL_DIRECT, DATABASE_URL_UNPOOLED, DATABASE_URL } = getMigrationEnv();
  return DATABASE_URL_DIRECT ?? DATABASE_URL_UNPOOLED ?? DATABASE_URL;
}

const suppliedUrl = migrationUrl();
if (!suppliedUrl) config({ path: [".env.local", ".env"], quiet: true });

const connectionString = suppliedUrl ?? migrationUrl();

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/*-schema.ts",
  out: "./drizzle",
  ...(connectionString ? { dbCredentials: { url: connectionString } } : {}),
});
