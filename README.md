<div align="center">

# Candor — Hire with clarity.

**Stop guessing. Start knowing.**  
An end-to-end, cloud-first SaaS platform for honest, verifiable technical hiring—unifying campus intake & resumes, sandboxed DSA & SQL assessments, built-in WebRTC video & Group Discussion rooms, live collaborative coding, and explainable anti-cheat telemetry.

**[Live Deployment → candor-beta.vercel.app](https://candor-beta.vercel.app)** · **[Launch 1-Click Interactive Demo](https://candor-beta.vercel.app/api/auth/demo)** · Persistent PostgreSQL + Private Vercel Blob Storage

![Next.js 15](https://img.shields.io/badge/Next.js-15-0F172A?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-2563EB?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-0F172A?style=flat-square&logo=prisma)
![Yjs CRDT](https://img.shields.io/badge/Realtime-Yjs%20%2B%20WebRTC-10B981?style=flat-square)
![Tauri](https://img.shields.io/badge/Lockdown%20Client-Rust%20%2F%20Tauri-F59E0B?style=flat-square&logo=tauri)
![Vitest](https://img.shields.io/badge/Tests-14%2F14%20Passing-10B981?style=flat-square&logo=vitest)

<br />

![Candor Platform Overview & Pricing](docs/images/landing-pricing.jpg)

</div>

---

## Why Candor?

Modern technical hiring and campus placement drives typically duct-tape **4 to 5 disconnected tools** together:

| Legacy Tool | What Breaks | How Candor Replaces It |
| :--- | :--- | :--- |
| **Google Forms + Drive** | Messy spreadsheets, broken resume links, manual CGPA/backlog filtering | **Structured Candidate Portal** with instant auto-eligibility rules, binary-validated PDF/DOCX resume vault, and 1-click Google Forms CSV import |
| **Legacy Coding OA Tools** | Weak SQL support, easy AI copy-paste cheating, opaque scoring | **Sandboxed DSA + First-Class SQL Engine** with interactive schema inspector, hidden dataset grading, and explainable behavioral integrity telemetry |
| **Zoom / Google Meet** | Candidates keep a second tab/window open; zero integration with code or resumes | **Built-In WebRTC Video, GD & Live IDE Rooms** with real-time Yjs editing, whiteboard, and speaking-time analytics in one tab |
| **Separate Live Editors** | Interviewers cannot verify if a candidate genuinely understands pasted code | **Private AI Co-Pilot Sidebar** generating live code-verification follow-up questions tailored to the candidate's exact code and SQL |
| **Spreadsheets & Notes** | Scattered stage tracking and inconsistent rubric feedback | **Multi-Stage Pipeline Kanban**, structured interviewer scorecards with AI summaries, ATS webhooks, and immutable audit logs |

---

## Product Walkthrough

### 1. Recruiter Dashboard, Candidate Directory & Code Playback
Manage hiring drives with a clean hairline KPI band, academic filters (`CGPA`, `Graduation Year`, `0 Backlogs`, `Stage`), Google Forms CSV import/export, tenant-scoped in-app PDF resume previews, explainable integrity dots (`Clear` vs `Flags`), and a 1x–16x **Code & SQL Playback** scrubber.

![Candor Recruiter Dashboard & Candidate Pipeline](docs/images/recruiter-dashboard.jpg)

---

### 2. Public Candidate Application Portal *(Replaces Google Forms)*
Every hiring drive generates a shareable public intake portal (`/apply/[orgSlug]/[jobSlug]`) capturing personal details, academic records (College, Degree, Branch, Graduation Year, CGPA, 10th/12th %, Active Backlogs), skills, GitHub/LinkedIn links, and binary-validated PDF/DOCX resumes—with live **Auto-Eligibility Verification** and automatic single-use OA invite generation for qualifying applicants.

![Candor Public Candidate Application Portal](docs/images/candidate-portal.jpg)

---

### 3. Timed Online Assessment Workspace *(MCQ + DSA + First-Class SQL)*
Candidates enter through a mandatory proctoring consent screen into a server-authoritative timed workspace featuring:
* **Multi-language DSA execution** (`Python 3`, `JavaScript`, `TypeScript`, `C++ 17`, `Java`, `Go`) with sample and hidden test cases.
* **First-class SQL sandbox** with an interactive **Database Schema & Sample Row Inspector**, syntax-highlighted Monaco SQL editor, live tabular query result grid, and order-sensitive/order-insensitive grading on sample + hidden datasets.
* **Continuous behavioral telemetry** (tab switches, focus loss, fullscreen exits, large paste & burst-insert detection) and periodic code replay snapshots.

![Candor Timed Online Assessment Workspace in SQL Mode](docs/images/oa-sql-workspace.jpg)

---

### 4. Live Collaborative Interview Room & Private AI Co-Pilot
Conduct technical coding, SQL, system design whiteboard, and HR rounds inside a single browser tab:
* **WebRTC Video & Audio** controls (camera, mic, screen share, raise hand) paired with a Question Bank quick-loader.
* **Real-time Yjs CRDT Monaco IDE** with separate preserved `Code IDE` and `SQL Sandbox` buffers, live remote cursor presence, and `Ctrl+Enter` execution.
* **Private Interviewer-Only Sidebar** *(completely hidden from candidates)* containing live **AI Verification Prompts**, side-by-side **Candidate PDF Resume**, real-time **Integrity Feed**, and a structured **Scorecard** that synthesizes an AI summary and advances the candidate's stage.

![Candor Live Collaborative Technical Interview Room](docs/images/live-interview-room.jpg)

---

## Complete Feature Set

### Phase 1 — Core Hiring & Assessment Platform
- **Multi-Tenant SaaS Auth & RBAC:** Workspace isolation (`OWNER`, `ADMIN`, `RECRUITER`, `INTERVIEWER`), `scrypt` password hashing, HMAC-SHA256 signed HTTP-only cookies, and edge route guards.
- **Candidate Intake & Resume Vault:** Shareable public apply portals, duplicate-application guard, Google Forms CSV import/export, academic auto-eligibility cutoffs, and authenticated tenant-scoped PDF/DOCX streaming.
- **Sandboxed Code & Ephemeral SQL Runners:** Isolated execution with host-secret scrubbing, wall-clock timeout kills, hidden test-case grading, and SQL schema inspection.
- **Behavioral Integrity Engine:** Explainable 0–100 Integrity Score, event breakdown timeline, and compressed keystroke/snapshot code playback.
- **Interactive Spotlight Tutorials:** Anchored step-by-step coachmarks with directional pointers and contextual `?` hints across every workspace.

### Phase 2 — End-to-End Hiring Pipeline & AI Co-Pilot
- **Multi-Stage Pipeline Kanban:** Fixed-height scrollable columns (`Applied → OA → GD → Tech → HR → Offer`) with instant stage progression and AI scorecard badges.
- **Group Discussion (GD) Rooms:** Multi-participant rooms with discussion topics, countdown timers, raise-hand queues, live speaking-time distribution bars, dynamic participant management, and moderator scoring.
- **AI Interviewer Co-Pilot:** Generates live verification follow-up questions tailored to the candidate's code or SQL (`OPENAI_API_KEY` supported with an intelligent AST/pattern-aware built-in analyzer).
- **Question Bank & Plagiarism Scanner:** Author MCQ, DSA, and SQL questions and run cross-candidate token-shingle Jaccard similarity scans across submissions.

### Phase 3 — Enterprise Proctoring & Governance
- **Live Proctor Command Center:** Monitor active OA sessions, watch real-time integrity streams, grant +10 minute timer extensions, broadcast live warning banners into active candidate sessions, and force-close attempts.
- **Lightweight Tauri Lockdown Desktop Client (`apps/lockdown-desktop`):** Native Rust desktop client inspecting running OS processes for screen-sharing/remote-desktop overlays, enforcing fullscreen kiosk mode, and signing `X-Candor-Lockdown-Attestation` session headers.
- **Subscription Billing, Webhooks, SSO & Audit Logs:** Plan tiers (`Starter`, `Growth`, `Enterprise`), candidate credit ledger, HMAC-SHA256 signed ATS webhooks, SAML/OIDC SSO settings, GDPR auto-purge retention policies, and immutable compliance audit trails.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["Next.js 15 App (Recruiter / Candidate / Interviewer)"]
        IDE["Monaco Editor + Yjs CRDT + WebRTC"]
        Lockdown["Phase 3: Tauri Lockdown Desktop Client (Rust)"]
    end

    subgraph Services["Backend & Realtime"]
        API["Next.js API Gateway (Auth, RBAC, Rate Limit, Health)"]
        RT["Realtime Server (apps/realtime — Yjs + WebRTC Signaling)"]
        CodeRunner["Isolated Code Sandbox (Local / Docker Containers)"]
        SqlRunner["Ephemeral In-Memory SQL Worker (node:sqlite)"]
        AI["AI Co-Pilot & Scorecard Synthesizer"]
    end

    subgraph Storage["Data & Files"]
        DB["Prisma ORM (Managed PostgreSQL)"]
        Vault["Private Tenant-Scoped Resume Vault (Vercel Blob / Disk)"]
    end

    Web --> API
    IDE --> RT
    Lockdown --> API
    API --> DB
    API --> Vault
    API --> CodeRunner
    API --> SqlRunner
    API --> AI
```

---

## Security & Hardening Highlights

- **Server-Authoritative Timers:** OA `expiresAt` timestamps are persisted server-side and enforced on every execution and final submission (never trusting the browser clock).
- **Sandbox Isolation:**
  - Candidate code runs with scrubbed environment variables (no access to `DATABASE_URL`, `CANDOR_SESSION_SECRET`, or API keys) and hard wall-clock kills against infinite loops.
  - Candidate SQL runs inside a fresh ephemeral child process with `ATTACH DATABASE`, `PRAGMA`, and `LOAD_EXTENSION` blocked and worker-level kills against infinite recursive CTEs.
  - Production mode (`CANDOR_SANDBOX_MODE="docker"`) runs code inside `--network=none --read-only --pids-limit=64 --memory=256m --cpus=0.5` Docker containers.
- **Resume Upload Protection:** Validates binary magic bytes (`%PDF-` / DOCX ZIP headers), caps uploads at 5 MB, prevents path traversal, and serves files exclusively through authenticated tenant-scoped routes.
- **API Hardening:** Sliding-window rate limiting on auth, public intake, and code execution routes; production security headers via `middleware.ts`; `/api/health` readiness endpoint.

---

## Repository Structure

```text
candor/
├── apps/
│   ├── web/                     # Next.js 15 App Router web app, APIs, Prisma schema, sandboxes, tests
│   │   ├── prisma/              # schema.prisma & realistic demo seed.ts
│   │   ├── src/app/             # Pages (Landing, Dashboard, Apply, OA, Interview, GD) + 15 API modules
│   │   ├── src/components/      # CandorLogo, AppShell, MonacoIde, WebRtcVideoPanel, FeatureTour, Toasts
│   │   ├── src/lib/             # auth, storage, eligibility, integrity, ai-copilot, rate-limit, sandboxes
│   │   └── Dockerfile           # Production web container
│   ├── realtime/                # Standalone WebSocket server (Yjs CRDT + WebRTC signaling + presence)
│   └── lockdown-desktop/        # Phase 3 Tauri (Rust) OS-level lockdown proctoring desktop client
├── docs/images/                 # Visual product showcase & brand assets
├── docker-compose.yml           # Production PostgreSQL 16 + Redis 7 + LiveKit SFU stack
├── .env.example                 # Environment configuration template
└── package.json                 # Root workspace scripts
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 24+** (includes native `node:sqlite` for ephemeral in-memory SQL grading sandboxes)
- **PostgreSQL 16** (run `docker compose up -d postgres` locally, or connect Prisma Postgres on Vercel)
- **Python 3** *(optional, for local Python DSA execution)*

### Setup & Run
```bash
# 1. Install all workspace dependencies
npm install

# 2. Start local PostgreSQL and configure environment variables
docker compose up -d postgres
cp .env.example apps/web/.env

# 3. Generate Prisma client, push PostgreSQL schema, and seed the Acme Engineering demo workspace
npm run db:generate -w apps/web
npm run db:push
npm run db:seed

# 4. Launch both Web App (port 3000) and Realtime Yjs Server (port 4001)
npm run dev
```

### Interactive Demo vs Real Workspaces
Candor supports **two side-by-side modes** in production:
- **1-Click Interactive Demo (`/api/auth/demo`):** Instant access into the pre-seeded **Acme Engineering** workspace (`elena@acme.dev` / `candor123`) with 6 candidates, real PDF resumes, DSA + SQL OAs, live interview rooms, and a 1-click **Reset Demo** button in the top bar.
- **Persistent Team Workspaces (`/signup`):** Any company can register their own isolated organization backed by managed **PostgreSQL** and **Private Vercel Blob** resume storage. Demo resets are strictly scoped to `acme-engineering` and never touch real workspaces.

### Demo Credentials & Direct Links
| Surface | URL | Notes |
| :--- | :--- | :--- |
| **Landing & Pricing** | http://localhost:3000 | Click **Take Tour** in the top nav |
| **Recruiter Sign In** | http://localhost:3000/login | Demo login: `elena@acme.dev` / `candor123` |
| **Candidate Directory** | http://localhost:3000/dashboard/candidates | Includes auto-launched Spotlight Tour, CSV Import & Resume Preview |
| **Public Student Form** | http://localhost:3000/apply/acme-engineering/campus-swe-data-2027 | Live academic intake + PDF resume upload + auto-eligibility |
| **Timed OA (DSA + SQL)** | http://localhost:3000/oa/demo-aarav-oa-token | Interactive SQL schema inspector + Python/JS/SQL sandboxes |
| **Live Interview Room** | http://localhost:3000/interview/demo-tech-round-2 | WebRTC video + Yjs Monaco IDE + Private AI Co-Pilot Sidebar |
| **Group Discussion Room** | http://localhost:3000/gd/demo-gd-cohort-a | Live speaker airtime tracking + moderator scoring |
| **Health Check** | http://localhost:3000/api/health | Database connectivity & latency probe |

---

## Testing & Production Deployment

### Run Automated Security & Grading Tests
```bash
npm test
```
Verifies Python/JS sandbox grading, infinite-loop timeouts, secret scrubbing, SQL `DENSE_RANK()` CTE grading, `ATTACH DATABASE` blocking, infinite recursive CTE kills, PDF magic-byte validation, academic eligibility screening, Google Forms CSV parsing, integrity scoring, plagiarism similarity, AI Co-Pilot prompts, and sliding-window rate limiting (**14/14 tests**).

### Production Build & Docker Infrastructure
```bash
# Build Next.js web app and TypeScript realtime server
npm run build

# Start PostgreSQL, Redis, and LiveKit SFU for cloud deployments
docker compose up -d
```

Candor runs out-of-the-box on **Vercel** with managed **Prisma Postgres** (`STORAGE_DATABASE_URL_POOLED` + `STORAGE_DATABASE_URL`) and **Private Vercel Blob** (`BLOB_READ_WRITE_TOKEN`), or self-hosted via `apps/web/Dockerfile`, `apps/realtime/Dockerfile`, and `docker-compose.yml`.
