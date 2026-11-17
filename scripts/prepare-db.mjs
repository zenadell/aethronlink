// Runs before `next build`.
// Local dev uses SQLite (prisma/schema.prisma). On Vercel with Neon (or any Postgres DATABASE_URL),
// switch the provider to PostgreSQL, regenerate the client and push the schema.
//
// Neon's Vercel integration provides:
//   POSTGRES_PRISMA_URL     pooled, Prisma-ready (pgbouncer=true) → used at runtime
//   DATABASE_URL_UNPOOLED   direct connection                      → used for schema changes
// Manual setups can use DATABASE_URL (+ optional DIRECT_URL) instead.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const env = process.env;
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
const isPg = (v) => /^postgres(ql)?:\/\//.test(v ?? "");

const urlVar = isPg(env.POSTGRES_PRISMA_URL) ? "POSTGRES_PRISMA_URL" : isPg(env.DATABASE_URL) ? "DATABASE_URL" : null;
const directVar = isPg(env.DATABASE_URL_UNPOOLED) ? "DATABASE_URL_UNPOOLED" : isPg(env.DIRECT_URL) ? "DIRECT_URL" : null;

if (urlVar) {
  const file = "prisma/schema.prisma";
  let s = readFileSync(file, "utf8")
    .replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"')
    .replace(/url\s*=\s*env\("DATABASE_URL"\)/, `url       = env("${urlVar}")${directVar ? `\n  directUrl = env("${directVar}")` : ""}`);
  writeFileSync(file, s);
  console.log(`[prepare-db] PostgreSQL via ${urlVar}${directVar ? ` (schema changes via ${directVar})` : ""}`);
  run("npx prisma generate");
  if (env.VERCEL || env.DB_PUSH === "1") {
    // Neon's free tier sleeps when idle; the first connection can fail while it wakes. Retry a few times.
    for (let i = 1; ; i++) {
      try { run("npx prisma db push --skip-generate"); run("node scripts/data-fixes.mjs"); break; }
      catch (e) {
        if (i >= 4) throw e;
        console.log(`[prepare-db] db push failed (attempt ${i}), retrying in ${i * 5}s…`);
        execSync(`sleep ${i * 5}`);
      }
    }
  }
} else {
  console.log("[prepare-db] SQLite (local)");
  run("npx prisma generate");
}
