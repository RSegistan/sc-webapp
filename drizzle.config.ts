import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

const suppliedUrl = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
if (!suppliedUrl && existsSync(".env.local")) loadEnvFile(".env.local");

const connectionString = suppliedUrl ?? process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/*-schema.ts",
  out: "./drizzle",
  ...(connectionString ? { dbCredentials: { url: connectionString } } : {}),
});
