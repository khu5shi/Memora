import { randomBytes } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
const test = process.argv.includes("--e2e");
const port = Number(process.env.PORT || (test ? 3271 : 3000));
const root = resolve(".local");
mkdirSync(root, { recursive: true });
const key = () => randomBytes(32).toString("hex");
const path = resolve(root, "keys.json");
if (!existsSync(path))
  writeFileSync(
    path,
    JSON.stringify({
      SESSION_SECRET: key(),
      CREDENTIAL_PEPPER: key(),
      DATA_ENCRYPTION_KEY: key(),
      CRON_SECRET: key(),
    }),
    { mode: 0o600 },
  );
const binary = existsSync(".local/mongod.exe")
  ? { systemBinary: resolve(".local/mongod.exe"), version: "8.0.17" }
  : {};
const dbPath = resolve(root, "db");
mkdirSync(dbPath, { recursive: true });
const rs = await MongoMemoryReplSet.create({
  binary,
  replSet: { count: 1, storageEngine: "wiredTiger" },
  instanceOpts: test ? [{}] : [{ dbPath, port: 27849 }],
});
const uri = rs.getUri("memora");
if (test) writeFileSync(".local/e2e-uri", uri);
const env = {
  ...process.env,
  ...JSON.parse(readFileSync(path, "utf8")),
  APP_BASE_URL: "http://127.0.0.1:" + port,
  MONGODB_URI: uri,
  MEMORA_TEST_MEDIA: "1",
  NEXT_TELEMETRY_DISABLED: "1",
};
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  { env, stdio: "inherit", windowsHide: true },
);
async function close() {
  await rs.stop({ doCleanup: test, force: false });
  process.exit();
}
app.on("exit", close);
process.on("SIGINT", () => app.kill());
process.on("SIGTERM", () => app.kill());
