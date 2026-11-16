// Runs before `next build`.
// Local dev uses SQLite (prisma/schema.prisma). When DATABASE_URL points at Postgres
// (Neon on Vercel), switch the provider, regenerate the client, and on Vercel push the schema.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "";
const run = (cmd) => execSync(cmd, { stdio: "inherit" });

if (/^postgres(ql)?:\/\//.test(url)) {
  const file = "prisma/schema.prisma";
  let s = readFileSync(file, "utf8").replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"');
  // Neon: pooled URL at runtime, direct URL for schema changes.
  if (process.env.DIRECT_URL && !s.includes("directUrl")) s = s.replace(/url\s*=\s*env\("DATABASE_URL"\)/, 'url       = env("DATABASE_URL")\n  directUrl = env("DIRECT_URL")');
  writeFileSync(file, s);
  console.log("[prepare-db] Using PostgreSQL");
  run("npx prisma generate");
  if (process.env.VERCEL || process.env.DB_PUSH === "1") run("npx prisma db push --skip-generate");
} else {
  console.log("[prepare-db] Using SQLite (local)");
  run("npx prisma generate");
}
