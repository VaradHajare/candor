import { execSync } from "node:child_process";

const directPostgres =
  process.env.STORAGE_DATABASE_URL ||
  (process.env.DATABASE_URL?.startsWith("postgres") ? process.env.DATABASE_URL : undefined);

const pooledPostgres =
  process.env.STORAGE_DATABASE_URL_POOLED ||
  directPostgres;

const buildEnv = {
  ...process.env,
  ...(pooledPostgres ? { STORAGE_DATABASE_URL_POOLED: pooledPostgres } : {}),
  ...(directPostgres ? { STORAGE_DATABASE_URL: directPostgres } : {}),
};

console.log("[candor] Generating Prisma PostgreSQL client...");
execSync("npx prisma generate", { stdio: "inherit", env: buildEnv });

if (directPostgres) {
  console.log("[candor] Syncing schema to managed PostgreSQL (safe non-destructive db push)...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env: buildEnv });

  console.log("[candor] Ensuring idempotent Acme Engineering interactive demo workspace...");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env: buildEnv });
} else {
  console.warn(
    "[candor] STORAGE_DATABASE_URL not set at build time — skipping db push & demo seed."
  );
}

console.log("[candor] Building Next.js production bundle...");
execSync("npx next build", { stdio: "inherit", env: buildEnv });
