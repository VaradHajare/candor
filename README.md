# Candor — Hire with clarity.

**Candor** is a cloud-first, end-to-end technical hiring, SQL & DSA assessment, campus intake, live collaborative interview, and behavioral integrity SaaS platform.

## Architecture Overview

- `apps/web` — Next.js 15 (App Router) + TypeScript + Tailwind CSS + Prisma ORM + Monaco Editor + Yjs CRDT + WebRTC + Sandboxed Code & Ephemeral SQL Execution Engines
- `apps/realtime` — Standalone WebSocket server (`ws` + `yjs`) for sub-50ms collaborative coding, cursor presence, WebRTC signaling, GD speaking-time sync, and proctor broadcasts
- `apps/lockdown-desktop` — Phase 3 Lightweight Tauri (Rust) OS-level proctoring desktop client for strict lockdown exams
- `docker-compose.yml` — Production PostgreSQL 16 + Redis 7 + LiveKit SFU deployment stack

## Quick Start

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

- **Web App:** http://localhost:3000
- **Realtime Yjs Server:** ws://localhost:4001
- **Demo Recruiter Login:** `elena@acme.dev` / `candor123`
- **Live Student Application Form:** http://localhost:3000/apply/acme-engineering/campus-swe-data-2027
- **Demo Timed OA (MCQ + DSA + SQL):** http://localhost:3000/oa/demo-aarav-oa-token
- **Demo Live Interview Room:** http://localhost:3000/interview/demo-tech-round-2
- **Demo Group Discussion Room:** http://localhost:3000/gd/demo-gd-cohort-a

## Running Verification Tests

```bash
npm test
npm run build
```
