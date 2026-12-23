<div align="center">

# Candor

**Hire with clarity.**  
An end-to-end, cloud-first SaaS platform for honest, verifiable technical hiring—unifying campus intake & resume screening, sandboxed DSA & SQL assessments, built-in WebRTC video & Group Discussion rooms, live collaborative coding, and explainable anti-cheat telemetry.

<br />

<a href="https://candor-beta.vercel.app"><img src="https://img.shields.io/badge/Live_Deployment-candor--beta.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Deployment" /></a>
<a href="https://candor-beta.vercel.app/api/auth/demo"><img src="https://img.shields.io/badge/1--Click_Demo-Launch_Workspace-0F172A?style=for-the-badge" alt="Launch Interactive Demo" /></a>

<br />

![Next.js 15](https://img.shields.io/badge/Next.js-15-0F172A?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-2563EB?style=flat-square&logo=typescript&logoColor=white)
![Prisma ORM](https://img.shields.io/badge/Prisma-PostgreSQL_16-0F172A?style=flat-square&logo=prisma&logoColor=white)
![Realtime](https://img.shields.io/badge/Realtime-Yjs_%2B_WebRTC-10B981?style=flat-square)
![Tauri](https://img.shields.io/badge/Lockdown_Client-Rust_%2F_Tauri-F59E0B?style=flat-square&logo=tauri&logoColor=white)
![Vitest](https://img.shields.io/badge/Tests-14%2F14_Passing-10B981?style=flat-square&logo=vitest&logoColor=white)

<br />

[Why Candor](#why-candor) · [Product Walkthrough](#product-walkthrough) · [System Architecture](#system-architecture) · [Security](#security--hardening-highlights) · [Pricing](#subscription-tiers) · [Quick Start](#quick-start-local-development) · [Live Links](#live-surfaces--demo-credentials) · [Deployment](#testing--production-deployment)

<br />

![Candor Platform Overview & Pricing](docs/images/landing-pricing.jpg)

</div>

---

## Why Candor?

Modern technical hiring and campus placement drives typically stitch together **4 to 5 disconnected tools**:

| Legacy Tool | What Breaks | How Candor Replaces It |
| :--- | :--- | :--- |
| **Google Forms + Drive** | Messy spreadsheets, broken resume links, manual CGPA/backlog filtering | **Structured Candidate Portal** with instant auto-eligibility rules, binary-validated PDF/DOCX resume vault, and 1-click Google Forms CSV import |
| **Legacy Coding OA Tools** | Weak SQL support, easy AI copy-paste cheating, opaque scoring | **Sandboxed DSA + First-Class SQL Engine** with interactive schema inspector, hidden dataset grading, and explainable behavioral integrity telemetry |
| **Zoom / Google Meet** | Candidates keep a second tab/window open; zero integration with code or resumes | **Built-In WebRTC Video, GD & Live IDE Rooms** with real-time Yjs editing, whiteboard, and speaking-time analytics in one tab |
| **Separate Live Editors** | Interviewers cannot verify if a candidate genuinely understands pasted code | **Private AI Co-Pilot Sidebar** generating live code-verification follow-up questions tailored to the candidate's exact code and SQL |
| **Spreadsheets & Notes** | Scattered stage tracking and inconsistent rubric feedback | **Multi-Stage Pipeline Kanban**, structured interviewer scorecards with AI summaries, HMAC-signed ATS webhooks, and immutable audit logs |

---

## Product Walkthrough

### 1. Recruiter Dashboard, Candidate Directory & Code Playback
Manage hiring drives with a clean hairline KPI band, academic filters (`CGPA`, `Graduation Year`, `0 Backlogs`, `Stage`), Google Forms CSV import/export, tenant-scoped in-app PDF resume previews, explainable integrity dots (`Clear` vs `Flags`), and a 1x–16x **Code & SQL Playback** scrubber.  
→ Try live via [**1-Click Interactive Demo**](https://candor-beta.vercel.app/api/auth/demo)

![Candor Recruiter Dashboard & Candidate Pipeline](docs/images/recruiter-dashboard.jpg)

---

### 2. Public Candidate Application Portal *(Replaces Google Forms)*
Every hiring drive generates a shareable public intake portal (`/apply/[orgSlug]/[jobSlug]`) capturing personal details, academic records (College, Degree, Branch, Graduation Year, CGPA, 10th/12th %, Active Backlogs), skills, GitHub/LinkedIn links, and binary-validated PDF/DOCX resumes, with live **Auto-Eligibility Verification** and automatic single-use OA invite generation for qualifying applicants.  
→ Try live: [**Acme Engineering Campus Drive Portal**](https://candor-beta.vercel.app/apply/acme-engineering/campus-swe-data-2027)

![Candor Public Candidate Application Portal](docs/images/candidate-portal.jpg)

---

### 3. Timed Online Assessment Workspace *(MCQ + DSA + First-Class SQL)*
Candidates enter through a mandatory proctoring consent screen into a server-authoritative timed workspace featuring:
* **Multi-language DSA execution** (`Python 3`, `JavaScript`, `TypeScript`, `C++ 17`, `Java`, `Go`) with sample and hidden test cases.
* **First-class SQL sandbox** with an interactive **Database Schema & Sample Row Inspector**, syntax-highlighted Monaco SQL editor, live tabular query result grid, and order-sensitive/order-insensitive grading on sample + hidden datasets.
* **Continuous behavioral telemetry** (tab switches, focus loss, fullscreen exits, large paste & burst-insert detection) and periodic code replay snapshots.

→ Try live: [**Timed DSA + SQL Assessment Demo**](https://candor-beta.vercel.app/oa/demo-aarav-oa-token)

![Candor Timed Online Assessment Workspace in SQL Mode](docs/images/oa-sql-workspace.jpg)

---

### 4. Live Collaborative Interview Room & Private AI Co-Pilot
Conduct technical coding, SQL, system design whiteboard, and HR rounds inside a single browser tab:
* **WebRTC Video & Audio** controls (camera, mic, screen share, raise hand) paired with a Question Bank quick-loader.
* **Real-time Yjs CRDT Monaco IDE** with separate preserved `Code IDE` and `SQL Sandbox` buffers, live remote cursor presence, and `Ctrl+Enter` execution.
* **Private Interviewer-Only Sidebar** *(completely hidden from candidates)* containing live **AI Verification Prompts**, side-by-side **Candidate PDF Resume**, real-time **Integrity Feed**, and a structured **Scorecard** that synthesizes an AI summary and advances the candidate's stage.

→ Try live: [**Live Interview Room**](https://candor-beta.vercel.app/interview/demo-tech-round-2) · [**Group Discussion Room**](https://candor-beta.vercel.app/gd/demo-gd-cohort-a)

![Candor Live Collaborative Technical Interview Room](docs/images/live-interview-room.jpg)

---

## System Architecture

Candor separates **stateless control-plane APIs**, **low-latency WebSocket collaboration**, **isolated ephemeral execution workers**, and **multi-tenant data storage** so untrusted candidate code never shares privileges or secrets with application state.

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces"]
        Recruiter["Recruiter & Proctor Dashboard (Next.js 15)"]
        Candidate["Candidate Apply & Timed OA (Monaco + Telemetry)"]
        Collab["Live Interview & GD Rooms (Yjs CRDT + WebRTC)"]
        Lockdown["Lockdown Desktop Client (Tauri / Rust)"]
    end

    subgraph Edge["Control Plane — apps/web (Next.js 15 App Router)"]
        MW["Edge Middleware (Security Headers + Session Guard)"]
        API["21 API Route Handlers (Auth, RBAC, Rate Limit, Audit)"]
        AI["AI Co-Pilot & Scorecard Engine (OpenAI / AST Fallback)"]
        Hooks["ATS Webhook Dispatcher (HMAC-SHA256 Signed)"]
    end

    subgraph Realtime["Realtime Collaboration — apps/realtime (:4001)"]
        WS["WebSocket Server (Yjs Sync, WebRTC Signaling, Presence, Broadcast)"]
    end

    subgraph Sandboxes["Isolated Execution Workers"]
        CodeSbx["Code Sandbox (6 Languages, Scrubbed Env, Optional Docker)"]
        SqlSbx["SQL Sandbox (Ephemeral node:sqlite Worker, CTE Kill)"]
    end

    subgraph Storage["Multi-Tenant Persistence & External Systems"]
        PG["PostgreSQL 16 via Prisma ORM (Scoped by orgId)"]
        Vault["Private Resume Vault (Vercel Blob / Tenant Disk)"]
        ATS["External ATS / HRIS (Greenhouse, Lever, Workday)"]
    end

    Recruiter -->|"HTTPS + Signed Cookie"| MW
    Candidate -->|"HTTPS + OA Token"| MW
    Lockdown -->|"HTTPS + X-Candor-Lockdown-Attestation"| MW
    Collab -->|"HTTPS (Execute, Co-Pilot, Scorecard)"| MW
    Collab <-->|"WebSocket (Yjs CRDT + Signaling)"| WS

    MW --> API
    API -->|"Prisma Queries + Audit Trail"| PG
    API -->|"Magic-Byte Validated Stream"| Vault
    API -->|"Stdin + Hidden Test Cases"| CodeSbx
    API -->|"Schema + Seed + Candidate SQL"| SqlSbx
    API -->|"Code / SQL Context"| AI
    API -->|"Application / OA / Interview Events"| Hooks
    Hooks -->|"POST + X-Candor-Signature"| ATS
```

### Architecture Breakdown & Key Flows

| Layer | Responsibility | Implementation |
| :--- | :--- | :--- |
| **Edge Middleware & Auth** | Enforces security headers (`X-Frame-Options`, `Permissions-Policy`, `nosniff`), guards `/dashboard/*`, verifies `scrypt` hashes and HMAC-SHA256 HTTP-only session cookies, and isolates tenants via `orgId` + RBAC (`OWNER`, `ADMIN`, `RECRUITER`, `INTERVIEWER`). | [`middleware.ts`](apps/web/src/middleware.ts) · [`auth.ts`](apps/web/src/lib/auth.ts) · [`rate-limit.ts`](apps/web/src/lib/rate-limit.ts) |
| **Multi-Language Code Sandbox** | Runs Python 3 (`-I`), JS/TS (`--max-old-space-size=128`), C++ 17, Java, and Go in temp workspaces with stripped env vars and hard `SIGKILL` wall-clock timeouts; switches to `--network=none --read-only` Docker containers when `CANDOR_SANDBOX_MODE="docker"`. | [`code-runner.ts`](apps/web/src/lib/sandbox/code-runner.ts) |
| **Ephemeral SQL Worker** | Blocks `ATTACH DATABASE`, `PRAGMA`, `LOAD_EXTENSION`, and `VACUUM`, then spawns an isolated child process using in-memory `node:sqlite` per run to inspect schemas, grade sample + hidden datasets, and kill infinite recursive CTEs. | [`sql-runner.ts`](apps/web/src/lib/sandbox/sql-runner.ts) |
| **Realtime Yjs & WebRTC Server** | Maintains per-room `Y.Doc` CRDT state, relays remote cursors, language/whiteboard switches, WebRTC offer/answer/ICE signals (peer media flows directly P2P or via LiveKit SFU), GD speaking-time heartbeats, raise-hand queues, and proctor warning broadcasts. | [`apps/realtime/src/index.ts`](apps/realtime/src/index.ts) |
| **Integrity, Plagiarism & AI Co-Pilot** | Computes explainable 0–100 Integrity Scores (`CLEAR` / `REVIEW` / `FLAGGED`), runs token-shingle Jaccard similarity scans across submissions, and generates targeted follow-up questions via `OPENAI_API_KEY` or the built-in AST/pattern analyzer. | [`integrity.ts`](apps/web/src/lib/integrity.ts) · [`ai-copilot.ts`](apps/web/src/lib/ai-copilot.ts) |
| **Private Resume Vault** | Validates binary magic bytes (`%PDF-` / DOCX ZIP headers), enforces a 5 MB limit, prevents path traversal, and streams resumes exclusively through authenticated `orgId`-scoped routes backed by Private Vercel Blob or local disk. | [`storage.ts`](apps/web/src/lib/storage.ts) |
| **OS-Level Lockdown Client** | Native Rust/Tauri desktop binary scanning running OS processes for remote-desktop/overlay tools (`anydesk`, `teamviewer`, `obs`, `discord`, `zoom`, `rustdesk`, etc.) and signing `HMAC-SHA256` session attestation payloads. | [`main.rs`](apps/lockdown-desktop/src-tauri/src/main.rs) |
| **ATS Webhooks & Compliance** | Dispatches `X-Candor-Signature` (`sha256=...`) signed event payloads with 3.5s abort timeouts, logs immutable audit events, and tracks per-plan candidate credit usage. | [`webhooks.ts`](apps/web/src/lib/webhooks.ts) · [`billing.ts`](apps/web/src/lib/billing.ts) · [`schema.prisma`](apps/web/prisma/schema.prisma) |

---

## Complete Feature Set

### Phase 1: Core Hiring & Assessment Platform
- **Multi-Tenant SaaS Auth & RBAC:** Workspace isolation (`OWNER`, `ADMIN`, `RECRUITER`, `INTERVIEWER`), `scrypt` password hashing, HMAC-SHA256 signed HTTP-only cookies, and edge route guards.
- **Candidate Intake & Resume Vault:** Shareable public apply portals, duplicate-application guard, Google Forms CSV import/export, academic auto-eligibility cutoffs ([`eligibility.ts`](apps/web/src/lib/eligibility.ts)), and authenticated tenant-scoped PDF/DOCX streaming.
- **Sandboxed Code & Ephemeral SQL Runners:** Isolated execution with host-secret scrubbing, wall-clock timeout kills, hidden test-case grading, and SQL schema inspection.
- **Behavioral Integrity Engine:** Explainable 0–100 Integrity Score, event breakdown timeline, and compressed keystroke/snapshot code playback.
- **Interactive Spotlight Tutorials:** Anchored step-by-step coachmarks with directional pointers and contextual `?` hints across every workspace.

### Phase 2: End-to-End Hiring Pipeline & AI Co-Pilot
- **Multi-Stage Pipeline Kanban:** Fixed-height scrollable columns (`Applied → OA → GD → Tech → HR → Offer`) with instant stage progression and AI scorecard badges.
- **Group Discussion (GD) Rooms:** Multi-participant rooms with discussion topics, countdown timers, raise-hand queues, live speaking-time distribution bars, dynamic participant management, and moderator scoring.
- **AI Interviewer Co-Pilot:** Generates live verification follow-up questions tailored to the candidate's code or SQL (`OPENAI_API_KEY` supported with a built-in AST/pattern analyzer fallback).
- **Question Bank & Plagiarism Scanner:** Author MCQ, DSA, and SQL questions and run cross-candidate token-shingle Jaccard similarity scans across submissions.

### Phase 3: Enterprise Proctoring & Governance
- **Live Proctor Command Center:** Monitor active OA sessions, watch real-time integrity streams, grant +10 minute timer extensions, broadcast live warning banners into active candidate sessions, and force-close attempts.
- **Lightweight Tauri Lockdown Desktop Client ([`apps/lockdown-desktop`](apps/lockdown-desktop)):** Native Rust desktop client inspecting running OS processes for screen-sharing/remote-desktop overlays, enforcing fullscreen kiosk mode, and signing session attestation headers.
- **Subscription Billing, Webhooks, SSO & Audit Logs:** Plan tiers (`Starter`, `Growth`, `Enterprise`), candidate credit ledger, HMAC-SHA256 signed ATS webhooks, SAML/OIDC SSO settings, GDPR auto-purge retention policies, and immutable compliance audit trails.

---

## Subscription Tiers

Defined centrally in [`apps/web/src/lib/billing.ts`](apps/web/src/lib/billing.ts) and shared across the landing page, signup flow, and workspace billing dashboard:

| Plan | Monthly | Annual *(Save 20%)* | Monthly Credits | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Starter** | **$29 / mo** | **$23 / mo** | 50 candidates | DSA, SQL & MCQ assessments, Live IDE & WebRTC video, standard integrity signals |
| **Growth** *(Recommended)* | **$99 / mo** | **$79 / mo** | 250 candidates | Full Code & SQL Playback, AI Co-Pilot, Campus Intake Forms & Resume Vault, GD rooms |
| **Enterprise** | **Custom** | **Custom** | 2,500+ credits | 1,000+ concurrent campus exams, Tauri Lockdown Client, SAML/OIDC SSO, ATS webhooks & SLA |

---

## Security & Hardening Highlights

- **Server-Authoritative Timers:** OA `expiresAt` timestamps are persisted server-side and enforced on every execution and final submission (never trusting the browser clock).
- **Sandbox Isolation:**
  - Candidate code executes with scrubbed environment variables (no access to `STORAGE_DATABASE_URL`, `CANDOR_SESSION_SECRET`, or API keys) and hard `SIGKILL` wall-clock kills against infinite loops.
  - Candidate SQL executes inside a fresh ephemeral child process with `ATTACH DATABASE`, `PRAGMA`, `LOAD_EXTENSION`, and `VACUUM` blocked and worker-level timeout kills against infinite recursive CTEs.
  - Production mode (`CANDOR_SANDBOX_MODE="docker"`) runs code inside `--network=none --read-only --pids-limit=64 --memory=256m --cpus=0.5` Docker containers.
- **Resume Upload Protection:** Validates binary magic bytes (`%PDF-` / DOCX ZIP headers), caps uploads at 5 MB, blocks path traversal (`..` / cross-tenant keys), and serves files exclusively through authenticated tenant-scoped routes.
- **API Hardening:** Sliding-window rate limiting on auth, public intake, and code execution routes; production security headers via [`middleware.ts`](apps/web/src/middleware.ts); [`/api/health`](https://candor-beta.vercel.app/api/health) readiness probe.

---

## Repository Structure

```text
candor/
├── apps/
│   ├── web/                     # Next.js 15 App Router web app, APIs, Prisma schema, sandboxes, tests
│   │   ├── prisma/              # schema.prisma & realistic demo seed.ts
│   │   ├── src/app/             # Pages (Landing, Dashboard, Apply, OA, Interview, GD) + 21 API routes
│   │   ├── src/components/      # CandorLogo, AppShell, MonacoIde, WebRtcVideoPanel, FeatureTour, Toasts
│   │   ├── src/lib/             # auth, billing, storage, eligibility, integrity, ai-copilot, webhooks, sandboxes
│   │   └── Dockerfile           # Production web container
│   ├── realtime/                # Standalone WebSocket server (Yjs CRDT + WebRTC signaling + presence)
│   └── lockdown-desktop/        # Phase 3 Tauri (Rust) OS-level lockdown proctoring desktop client
├── docs/images/                 # Visual product showcase & brand assets
├── docker-compose.yml           # Local/prod PostgreSQL 16 + Redis 7 + LiveKit SFU stack
├── .env.example                 # Environment configuration template
└── package.json                 # Root workspace scripts
```

---

## Live Surfaces & Demo Credentials

Candor supports **two side-by-side modes** in production:
- **1-Click Interactive Demo ([`/api/auth/demo`](https://candor-beta.vercel.app/api/auth/demo)):** Instant access into the pre-seeded **Acme Engineering** workspace (`elena@acme.dev` / `candor123`) with 6 candidates, real PDF resumes, DSA + SQL OAs, live interview rooms, and a 1-click **Reset Demo** button in the top bar.
- **Persistent Team Workspaces ([`/signup`](https://candor-beta.vercel.app/signup)):** Any company can register their own isolated organization backed by managed **PostgreSQL** and **Private Vercel Blob** resume storage. Demo resets are strictly scoped to `acme-engineering` and never affect real workspaces.

| Surface | Live Production | Local Dev | Notes |
| :--- | :--- | :--- | :--- |
| **Landing & Pricing** | [candor-beta.vercel.app](https://candor-beta.vercel.app) | `http://localhost:3000` | Click **Take Tour** in the top nav |
| **1-Click Interactive Demo** | [/api/auth/demo](https://candor-beta.vercel.app/api/auth/demo) | `http://localhost:3000/api/auth/demo` | Signs in as Acme Engineering immediately |
| **Recruiter Sign In** | [/login](https://candor-beta.vercel.app/login) | `http://localhost:3000/login` | Demo login: `elena@acme.dev` / `candor123` |
| **Create Workspace** | [/signup](https://candor-beta.vercel.app/signup) | `http://localhost:3000/signup` | Self-serve isolated multi-tenant workspace |
| **Candidate Directory** | [/dashboard/candidates](https://candor-beta.vercel.app/dashboard/candidates) | `http://localhost:3000/dashboard/candidates` | Spotlight Tour, CSV Import & Resume Preview |
| **Public Student Form** | [/apply/acme-engineering/campus-swe-data-2027](https://candor-beta.vercel.app/apply/acme-engineering/campus-swe-data-2027) | `http://localhost:3000/apply/acme-engineering/campus-swe-data-2027` | Academic intake + PDF resume + auto-eligibility |
| **Timed OA (DSA + SQL)** | [/oa/demo-aarav-oa-token](https://candor-beta.vercel.app/oa/demo-aarav-oa-token) | `http://localhost:3000/oa/demo-aarav-oa-token` | Schema inspector + Python/JS/SQL sandboxes |
| **Live Interview Room** | [/interview/demo-tech-round-2](https://candor-beta.vercel.app/interview/demo-tech-round-2) | `http://localhost:3000/interview/demo-tech-round-2` | WebRTC video + Yjs IDE + Private AI Co-Pilot |
| **Group Discussion Room** | [/gd/demo-gd-cohort-a](https://candor-beta.vercel.app/gd/demo-gd-cohort-a) | `http://localhost:3000/gd/demo-gd-cohort-a` | Live speaker airtime + moderator scoring |
| **Health Check API** | [/api/health](https://candor-beta.vercel.app/api/health) | `http://localhost:3000/api/health` | Database connectivity & latency probe |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 24+** (includes native `node:sqlite` for ephemeral in-memory SQL grading sandboxes)
- **PostgreSQL 16** (run `docker compose up -d postgres` locally, or connect Prisma Postgres on Vercel)
- **Python 3** *(optional, for local Python DSA execution)*

### Setup & Run
```bash
# 1. Clone and install all workspace dependencies
git clone https://github.com/VaradHajare/candor.git
cd candor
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

See [`.env.example`](.env.example) for all supported environment variables (`STORAGE_DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `CANDOR_SESSION_SECRET`, `CANDOR_SANDBOX_MODE`, `OPENAI_API_KEY`).

---

## Testing & Production Deployment

### Run Automated Security & Grading Tests
```bash
npm test
```
Runs [`apps/web/src/__tests__/candor.test.ts`](apps/web/src/__tests__/candor.test.ts) (**14/14 tests**), verifying Python/JS sandbox grading, infinite-loop `SIGKILL` timeouts, host-secret scrubbing, SQL `DENSE_RANK()` CTE grading, `ATTACH DATABASE` blocking, infinite recursive CTE kills, PDF magic-byte validation, academic eligibility screening, Google Forms CSV parsing, integrity scoring, plagiarism similarity, AI Co-Pilot prompts, and sliding-window rate limiting.

### Production Build & Docker Infrastructure
```bash
# Build Next.js web app and TypeScript realtime server
npm run build

# Start PostgreSQL 16, Redis 7, and LiveKit SFU for cloud deployments
docker compose up -d
```

Candor runs out-of-the-box on **Vercel** with managed **Prisma Postgres** (`STORAGE_DATABASE_URL_POOLED` + `STORAGE_DATABASE_URL`) and **Private Vercel Blob** (`BLOB_READ_WRITE_TOKEN`), or self-hosted via [`apps/web/Dockerfile`](apps/web/Dockerfile), [`apps/realtime/Dockerfile`](apps/realtime/Dockerfile), and [`docker-compose.yml`](docker-compose.yml).
