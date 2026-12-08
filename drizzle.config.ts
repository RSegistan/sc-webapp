import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const connectionString = process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/*-schema.ts",
  out: "./drizzle",
  ...(connectionString ? { dbCredentials: { url: connectionString } } : {}),
});
