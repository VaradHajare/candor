import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const buildDbPath = path.join(cwd, "prisma", "template.db");
const buildEnv = {
  ...process.env,
  DATABASE_URL: `file:${buildDbPath}`,
  CANDOR_STORAGE_DIR: path.join(cwd, "uploads"),
};

if (fs.existsSync(buildDbPath)) {
  fs.rmSync(buildDbPath, { force: true });
}

console.log("[candor] Generating Prisma client...");
execSync("npx prisma generate", { stdio: "inherit", env: buildEnv });

console.log("[candor] Building pre-seeded template database for serverless runtime...");
execSync("npx prisma db push --skip-generate", { stdio: "inherit", env: buildEnv });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env: buildEnv });

console.log("[candor] Building Next.js production bundle...");
execSync("npx next build", { stdio: "inherit", env: process.env });
