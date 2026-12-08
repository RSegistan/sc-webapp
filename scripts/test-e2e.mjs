import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

function openPort() {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, "127.0.0.1");
    server.on("error", reject);
    server.on("listening", () => {
      const { port } = server.address();
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status ?? result.signal}`);
}

const postgresPort = await openPort();
const appPort = await openPort();
const testDir = mkdtempSync(join(tmpdir(), "nye-e2e-"));
const dataDir = join(testDir, "data");
const passwordFile = join(testDir, "password");
const databasePassword = randomBytes(20).toString("hex");
const databaseURL = `postgresql://nye_test:${databasePassword}@127.0.0.1:${postgresPort}/postgres`;
const baseURL = `http://127.0.0.1:${appPort}`;
const env = {
  ...process.env,
  DATABASE_URL: databaseURL,
  DATABASE_URL_DIRECT: databaseURL,
  DATABASE_DRIVER: "pg",
  EVENT_VENUE: "Sample Venue, Suite 4",
  EVENT_DIRECTIONS_URL: "https://example.com/sample-directions",
  BETTER_AUTH_URL: baseURL,
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  RSVP_TEST_NOW: process.env.E2E_CLOSED === "1" ? "2026-12-16T04:59:00Z" : "2026-12-15T12:00:00Z",
  E2E_BASE_URL: baseURL,
  HOST_USERNAME: "test-host",
  HOST_PASSWORD: randomBytes(20).toString("hex"),
  HOST_NAME: "Sample Host",
  HOST_EMAIL: "host@example.com",
  E2E_COHOST_USERNAME: "test-cohost",
  E2E_COHOST_PASSWORD: randomBytes(20).toString("hex"),
};

let started = false;

try {
  writeFileSync(passwordFile, `${databasePassword}\n`, { mode: 0o600 });
  run("initdb", ["-D", dataDir, "-U", "nye_test", "--auth=scram-sha-256", "--pwfile", passwordFile, "--no-sync"]);
  run("pg_ctl", ["-D", dataDir, "-l", join(testDir, "postgres.log"), "-o", `-h 127.0.0.1 -p ${postgresPort} -c unix_socket_directories=''`, "-w", "start"]);
  started = true;

  if (existsSync("drizzle/meta/_journal.json")) {
    run("npm", ["exec", "--", "drizzle-kit", "migrate"], env);
  } else {
    run("npm", ["exec", "--", "drizzle-kit", "push", "--schema=lib/db/*-schema.ts", "--dialect=postgresql", `--url=${env.DATABASE_URL}`], env);
  }
  if (existsSync("scripts/provision-host.ts")) {
    const provision = ["exec", "--", "tsx", "scripts/provision-host.ts"];
    run("npm", provision, env);
    run("npm", provision, {
      ...env,
      HOST_USERNAME: env.E2E_COHOST_USERNAME,
      HOST_PASSWORD: env.E2E_COHOST_PASSWORD,
      HOST_NAME: "Sample Co-host",
      HOST_EMAIL: "cohost@example.com",
    });
  }
  run("npm", ["exec", "--", "playwright", "test", ...process.argv.slice(2)], env);
} finally {
  if (started) run("pg_ctl", ["-D", dataDir, "-m", "fast", "-w", "stop"]);
  rmSync(testDir, { recursive: true, force: true });
}
