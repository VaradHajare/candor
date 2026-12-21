import type { PrismaClient } from "@prisma/client";
import { hashPassword } from "./auth";
import { buildSamplePdfBuffer, saveTenantResume } from "./storage";

export const DEMO_ORG_SLUG = "acme-engineering";
export const DEMO_EMAIL = "elena@acme.dev";
export const DEMO_JOB_SLUG = "campus-swe-data-2027";

const SEED_CANDIDATES = [
  {
    name: "Aarav Sharma",
    email: "aarav.sharma@iitd.ac.in",
    phone: "+91 98765 43210",
    college: "IIT Delhi",
    degree: "B.Tech",
    branch: "Computer Science",
    gradYear: 2027,
    cgpa: 8.9,
    tenthPct: 95.4,
    twelfthPct: 94.2,
    activeBacklogs: 0,
    skills: ["Python", "SQL", "TypeScript", "C++", "PostgreSQL"],
    githubUrl: "https://github.com/aaravsharma",
    linkedinUrl: "https://linkedin.com/in/aaravsharma",
    stage: "Tech",
    oaScore: 94,
    sqlScore: 100,
    integrityScore: 98,
    flags: 0,
    token: "demo-aarav-oa-token",
  },
  {
    name: "Priya Nair",
    email: "priya.nair@nitt.edu",
    phone: "+91 98123 44510",
    college: "NIT Trichy",
    degree: "B.Tech",
    branch: "Information Technology",
    gradYear: 2027,
    cgpa: 9.1,
    tenthPct: 96.0,
    twelfthPct: 95.1,
    activeBacklogs: 0,
    skills: ["Java", "SQL", "Go", "Distributed Systems"],
    githubUrl: "https://github.com/priyanair",
    linkedinUrl: "https://linkedin.com/in/priyanair",
    stage: "HR",
    oaScore: 91,
    sqlScore: 95,
    integrityScore: 96,
    flags: 0,
    token: "demo-priya-oa-token",
  },
  {
    name: "Rohan Verma",
    email: "rohan.verma@pilani.bits-pilani.ac.in",
    phone: "+91 99881 22334",
    college: "BITS Pilani",
    degree: "B.E.",
    branch: "Computer Science",
    gradYear: 2027,
    cgpa: 8.4,
    tenthPct: 92.0,
    twelfthPct: 91.5,
    activeBacklogs: 0,
    skills: ["Python", "SQL", "React", "Node.js"],
    githubUrl: "https://github.com/rohanverma",
    linkedinUrl: "https://linkedin.com/in/rohanverma",
    stage: "OA",
    oaScore: 86,
    sqlScore: 80,
    integrityScore: 64,
    flags: 3,
    token: "demo-rohan-oa-token",
  },
  {
    name: "Ananya Iyer",
    email: "ananya.iyer@iiit.ac.in",
    phone: "+91 97412 55890",
    college: "IIIT Hyderabad",
    degree: "B.Tech",
    branch: "ECE",
    gradYear: 2027,
    cgpa: 8.7,
    tenthPct: 94.8,
    twelfthPct: 93.6,
    activeBacklogs: 0,
    skills: ["C++", "Python", "SQL", "ML"],
    githubUrl: "https://github.com/ananyaiyer",
    linkedinUrl: "https://linkedin.com/in/ananyaiyer",
    stage: "GD",
    oaScore: 89,
    sqlScore: 90,
    integrityScore: 99,
    flags: 0,
    token: "demo-ananya-oa-token",
  },
  {
    name: "Kabir Mehta",
    email: "kabir.mehta@dtu.ac.in",
    phone: "+91 98110 77321",
    college: "DTU",
    degree: "B.Tech",
    branch: "Software Engineering",
    gradYear: 2027,
    cgpa: 7.9,
    tenthPct: 89.2,
    twelfthPct: 88.4,
    activeBacklogs: 0,
    skills: ["JavaScript", "SQL", "Next.js"],
    githubUrl: "https://github.com/kabirmehta",
    linkedinUrl: "https://linkedin.com/in/kabirmehta",
    stage: "OA",
    oaScore: 78,
    sqlScore: 75,
    integrityScore: 71,
    flags: 2,
    token: "demo-kabir-oa-token",
  },
  {
    name: "Sneha Kulkarni",
    email: "sneha.kulkarni@coep.ac.in",
    phone: "+91 96570 11229",
    college: "COEP",
    degree: "B.Tech",
    branch: "Computer Science",
    gradYear: 2027,
    cgpa: 8.6,
    tenthPct: 95.0,
    twelfthPct: 93.0,
    activeBacklogs: 0,
    skills: ["Python", "SQL", "Docker", "FastAPI"],
    githubUrl: "https://github.com/snehakulkarni",
    linkedinUrl: "https://linkedin.com/in/snehakulkarni",
    stage: "Tech",
    oaScore: 88,
    sqlScore: 92,
    integrityScore: 97,
    flags: 0,
    token: "demo-sneha-oa-token",
  },
];

/**
 * Idempotently seeds (or resets) ONLY the Acme Engineering demo workspace.
 * Never modifies or deletes any other customer Organization in PostgreSQL.
 */
export async function seedDemoWorkspace(
  prisma: PrismaClient,
  options: { reset?: boolean } = {}
) {
  const { reset = false } = options;

  // 1. Demo Organization
  const org = await prisma.organization.upsert({
    where: { slug: DEMO_ORG_SLUG },
    update: reset
      ? {
          name: "Acme Engineering",
          planTier: "GROWTH",
          candidateCredits: 250,
          creditsUsed: 42,
          retentionDays: 180,
        }
      : {},
    create: {
      name: "Acme Engineering",
      slug: DEMO_ORG_SLUG,
      planTier: "GROWTH",
      candidateCredits: 250,
      creditsUsed: 42,
      retentionDays: 180,
    },
  });

  // 2. Demo Users (Recruiter Owner & Senior Interviewer)
  const recruiter = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      name: "Elena Rostova",
      passwordHash: hashPassword("candor123"),
    },
  });

  const interviewer = await prisma.user.upsert({
    where: { email: "marcus@acme.dev" },
    update: {},
    create: {
      email: "marcus@acme.dev",
      name: "Marcus Chen",
      passwordHash: hashPassword("candor123"),
    },
  });

  await prisma.membership.upsert({
    where: { orgId_userId: { orgId: org.id, userId: recruiter.id } },
    update: { role: "OWNER" },
    create: { orgId: org.id, userId: recruiter.id, role: "OWNER" },
  });

  await prisma.membership.upsert({
    where: { orgId_userId: { orgId: org.id, userId: interviewer.id } },
    update: { role: "INTERVIEWER" },
    create: { orgId: org.id, userId: interviewer.id, role: "INTERVIEWER" },
  });

  // If resetting, wipe ONLY Acme Engineering's mutable demo records cleanly
  if (reset) {
    const seedEmails = SEED_CANDIDATES.map((c) => c.email);
    await prisma.scorecard.deleteMany({ where: { orgId: org.id } });
    await prisma.integrityEvent.deleteMany({ where: { orgId: org.id } });
    await prisma.interviewRoom.deleteMany({ where: { orgId: org.id } });
    await prisma.assessmentAttempt.deleteMany({ where: { orgId: org.id } });
    await prisma.application.deleteMany({ where: { orgId: org.id } });
    await prisma.candidate.deleteMany({
      where: { orgId: org.id, email: { notIn: seedEmails } },
    });
    await prisma.jobOpening.deleteMany({
      where: { orgId: org.id, slug: { not: DEMO_JOB_SLUG } },
    });
  }

  // 3. Questions: MCQ, DSA Coding (Python/JS/C++), and First-Class SQL
  const existingQs = await prisma.question.findMany({ where: { orgId: org.id } });
  let qMcq = existingQs.find((q) => q.type === "MCQ");
  let qDsa = existingQs.find((q) => q.type === "CODE");
  let qSql = existingQs.find((q) => q.type === "SQL");

  if (!qMcq) {
    qMcq = await prisma.question.create({
      data: {
        orgId: org.id,
        type: "MCQ",
        title: "Database Indexing & Time Complexity",
        difficulty: "EASY",
        points: 50,
        tagsJson: JSON.stringify(["Databases", "Systems"]),
        promptMd:
          "Which PostgreSQL index type is best suited for high-cardinality range queries (`BETWEEN`, `>=`, `ORDER BY`) on a `created_at` timestamp column?",
        mcqOptionsJson: JSON.stringify([
          { id: "a", text: "Hash Index" },
          { id: "b", text: "B-Tree Index" },
          { id: "c", text: "GIN Index" },
          { id: "d", text: "Bloom Filter Index" },
        ]),
        mcqCorrectJson: JSON.stringify(["b"]),
      },
    });
  }

  if (!qDsa) {
    qDsa = await prisma.question.create({
      data: {
        orgId: org.id,
        type: "CODE",
        title: "Top K Frequent Events",
        difficulty: "MEDIUM",
        points: 100,
        tagsJson: JSON.stringify(["Heap", "Hash Map", "DSA"]),
        promptMd:
          "Given an integer `k` on line 1 and a space-separated list of integer event IDs on line 2, output the `k` most frequent event IDs sorted in ascending order (space-separated).\n\n**Constraints:**\n- `1 <= n <= 10^5`\n- `1 <= k <= unique(events)`\n- Expected time complexity: `O(n log k)`.",
        starterCodeJson: JSON.stringify({
          python: `from collections import Counter\nimport heapq\nimport sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n    k = int(data[0])\n    events = list(map(int, data[1:]))\n    counts = Counter(events)\n    top_k = [eid for eid, _ in heapq.nlargest(k, counts.items(), key=lambda x: (x[1], -x[0]))]\n    top_k.sort()\n    print(" ".join(map(str, top_k)))\n\nif __name__ == "__main__":\n    solve()\n`,
          javascript: `const fs = require("fs");\nconst tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);\nif (tokens.length > 1) {\n  const k = Number(tokens[0]);\n  const freq = new Map();\n  for (let i = 1; i < tokens.length; i++) {\n    const n = Number(tokens[i]);\n    freq.set(n, (freq.get(n) || 0) + 1);\n  }\n  const res = [...freq.entries()]\n    .sort((a, b) => b[1] - a[1] || a[0] - b[0])\n    .slice(0, k)\n    .map((x) => x[0])\n    .sort((a, b) => a - b);\n  console.log(res.join(" "));\n}\n`,
        }),
        testCasesJson: JSON.stringify([
          {
            name: "Sample Case 1",
            input: "2\n1 1 1 2 2 3\n",
            expectedOutput: "1 2",
            hidden: false,
          },
          {
            name: "Sample Case 2",
            input: "1\n7\n",
            expectedOutput: "7",
            hidden: false,
          },
          {
            name: "Hidden Case 3 (Ties & Negative IDs)",
            input: "2\n4 4 4 1 1 2 2 2 3\n",
            expectedOutput: "2 4",
            hidden: true,
          },
          {
            name: "Hidden Case 4 (Large K)",
            input: "3\n9 9 8 8 8 7 6 6\n",
            expectedOutput: "6 8 9",
            hidden: true,
          },
        ]),
      },
    });
  }

  if (!qSql) {
    qSql = await prisma.question.create({
      data: {
        orgId: org.id,
        type: "SQL",
        title: "Top Earning Engineers by Department",
        difficulty: "MEDIUM",
        points: 100,
        tagsJson: JSON.stringify(["SQL", "Window Functions", "CTE"]),
        promptMd:
          "Write a SQL query to find the **top 3 highest-earning employees** in each department.\n\n- Return columns: `department`, `employee_name`, `salary`, and `rank`.\n- Include employees with identical salaries if tied for top 3 (use `DENSE_RANK()`).\n- Order output by `department ASC`, then `salary DESC`.",
        starterCodeJson: JSON.stringify({
          sql: `WITH ranked_salaries AS (\n  SELECT\n    d.dept_name AS department,\n    e.name AS employee_name,\n    e.salary,\n    DENSE_RANK() OVER (\n      PARTITION BY d.dept_name\n      ORDER BY e.salary DESC\n    ) AS rank\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.id\n)\nSELECT department, employee_name, salary, rank\nFROM ranked_salaries\nWHERE rank <= 3\nORDER BY department ASC, salary DESC;`,
        }),
        sqlSchemaSql: `CREATE TABLE departments (\n  id INT PRIMARY KEY,\n  dept_name VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE employees (\n  id INT PRIMARY KEY,\n  name VARCHAR(100) NOT NULL,\n  dept_id INT REFERENCES departments(id),\n  salary INT NOT NULL\n);`,
        sqlSampleSeedSql: `INSERT INTO departments VALUES (1, 'Engineering'), (2, 'Product'), (3, 'Marketing');\nINSERT INTO employees VALUES\n  (1, 'Alice Smith', 1, 125000),\n  (2, 'Priya Nair', 1, 185000),\n  (3, 'Marcus Chen', 1, 172000),\n  (4, 'Sofia Rossi', 1, 168000),\n  (5, 'Elena Vance', 2, 164000);`,
        sqlHiddenSeedSql: `INSERT INTO departments VALUES (1, 'Engineering'), (2, 'Data');\nINSERT INTO employees VALUES\n  (1, 'A', 1, 200000),\n  (2, 'B', 1, 200000),\n  (3, 'C', 1, 180000),\n  (4, 'D', 1, 170000),\n  (5, 'E', 1, 150000),\n  (6, 'F', 2, 190000);`,
        sqlExpectedQuery: `WITH ranked_salaries AS (\n  SELECT\n    d.dept_name AS department,\n    e.name AS employee_name,\n    e.salary,\n    DENSE_RANK() OVER (\n      PARTITION BY d.dept_name\n      ORDER BY e.salary DESC\n    ) AS rank\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.id\n)\nSELECT department, employee_name, salary, rank\nFROM ranked_salaries\nWHERE rank <= 3\nORDER BY department ASC, salary DESC;`,
        sqlOrderSensitive: false,
      },
    });
  }

  // 4. Assessment combining MCQ + DSA + SQL
  let assessment = await prisma.assessment.findFirst({
    where: { orgId: org.id, title: "SWE & Data Core Assessment 2027" },
  });
  if (!assessment) {
    assessment = await prisma.assessment.create({
      data: {
        orgId: org.id,
        title: "SWE & Data Core Assessment 2027",
        description:
          "Timed technical assessment covering Databases MCQ, DSA in Python/JS/C++, and PostgreSQL/SQL window functions.",
        durationSec: 3600,
        passingPct: 65,
        strictLockdown: false,
        questions: {
          create: [
            { questionId: qMcq.id, orderIndex: 0 },
            { questionId: qDsa.id, orderIndex: 1 },
            { questionId: qSql.id, orderIndex: 2 },
          ],
        },
      },
    });
  }

  // 5. Job Opening / Campus Drive
  const job = await prisma.jobOpening.upsert({
    where: {
      orgId_slug: { orgId: org.id, slug: DEMO_JOB_SLUG },
    },
    update: reset
      ? {
          title: "Campus SWE & Data Drive (2027)",
          status: "ACTIVE",
          assessmentId: assessment.id,
        }
      : {
          title: "Campus SWE & Data Drive (2027)",
        },
    create: {
      orgId: org.id,
      slug: DEMO_JOB_SLUG,
      title: "Campus SWE & Data Drive (2027)",
      department: "Engineering & Data",
      location: "Remote / Hybrid",
      description:
        "End-to-end campus hiring drive for Software & Data Engineers. Includes automated eligibility screening, DSA + SQL OA, Group Discussion, Live Collaborative Tech Round, and HR.",
      publicApplyEnabled: true,
      assessmentId: assessment.id,
      eligibilityRulesJson: JSON.stringify({
        minCgpa: 7.5,
        maxBacklogs: 0,
        allowedGradYears: [2026, 2027],
        requireResume: true,
      }),
    },
  });

  // 6. Seed 6 realistic candidates with private PDF resumes (uploaded once to Vercel Blob / disk)
  let aaravAppId = "";

  for (const c of SEED_CANDIDATES) {
    const existingCand = await prisma.candidate.findUnique({
      where: { orgId_email: { orgId: org.id, email: c.email } },
    });

    let resumeFields: {
      resumeStorageKey: string;
      resumeFileName: string;
      resumeMimeType: string;
      resumeSizeBytes: number;
    };

    if (existingCand?.resumeStorageKey) {
      resumeFields = {
        resumeStorageKey: existingCand.resumeStorageKey,
        resumeFileName: existingCand.resumeFileName || `${c.name.replace(/\s+/g, "_")}_Resume.pdf`,
        resumeMimeType: existingCand.resumeMimeType || "application/pdf",
        resumeSizeBytes: existingCand.resumeSizeBytes || 0,
      };
    } else {
      const pdfBuf = buildSamplePdfBuffer([
        `${c.name} (Curriculum Vitae)`,
        `Email: ${c.email}  |  Phone: ${c.phone}`,
        `Education: ${c.degree} in ${c.branch}, ${c.college} (Class of ${c.gradYear})`,
        `Academic Record: CGPA ${c.cgpa.toFixed(2)}  |  12th: ${c.twelfthPct}%  |  10th: ${c.tenthPct}%  |  Backlogs: ${c.activeBacklogs}`,
        `Core Skills: ${c.skills.join(", ")}`,
        `Projects:`,
        `1. Distributed Query Engine: Built columnar SQL planner & B-Tree index in ${c.skills[0]}.`,
        `2. Realtime Telemetry Pipeline: Processed 40k events/sec with sub-30ms p99 latency.`,
        `GitHub: ${c.githubUrl}`,
        `LinkedIn: ${c.linkedinUrl}`,
      ]);

      const fileMeta = await saveTenantResume(
        org.id,
        `${c.name.replace(/\s+/g, "_")}_Resume.pdf`,
        "application/pdf",
        pdfBuf
      );

      resumeFields = {
        resumeStorageKey: fileMeta.storageKey,
        resumeFileName: fileMeta.fileName,
        resumeMimeType: fileMeta.mimeType,
        resumeSizeBytes: fileMeta.sizeBytes,
      };
    }

    const cand = await prisma.candidate.upsert({
      where: { orgId_email: { orgId: org.id, email: c.email } },
      update: reset
        ? {
            name: c.name,
            cgpa: c.cgpa,
            activeBacklogs: c.activeBacklogs,
            skillsJson: JSON.stringify(c.skills),
            ...resumeFields,
          }
        : {},
      create: {
        orgId: org.id,
        email: c.email,
        name: c.name,
        phone: c.phone,
        college: c.college,
        degree: c.degree,
        branch: c.branch,
        gradYear: c.gradYear,
        cgpa: c.cgpa,
        tenthPct: c.tenthPct,
        twelfthPct: c.twelfthPct,
        activeBacklogs: c.activeBacklogs,
        skillsJson: JSON.stringify(c.skills),
        githubUrl: c.githubUrl,
        linkedinUrl: c.linkedinUrl,
        ...resumeFields,
        source: "FORM",
      },
    });

    const app = await prisma.application.upsert({
      where: { jobId_candidateId: { jobId: job.id, candidateId: cand.id } },
      update: reset
        ? {
            currentStage: c.stage,
            eligibilityStatus: "ELIGIBLE",
            oaScore: c.oaScore,
            sqlScore: c.sqlScore,
            integrityScore: c.integrityScore,
            overallScore: Math.round((c.oaScore + c.sqlScore) / 2),
            status: "ACTIVE",
          }
        : {},
      create: {
        orgId: org.id,
        jobId: job.id,
        candidateId: cand.id,
        currentStage: c.stage,
        eligibilityStatus: "ELIGIBLE",
        eligibilityNotes:
          "CGPA threshold met (≥ 7.5) · 0 Active Backlogs verified · 2027 Cohort",
        oaScore: c.oaScore,
        sqlScore: c.sqlScore,
        integrityScore: c.integrityScore,
        overallScore: Math.round((c.oaScore + c.sqlScore) / 2),
      },
    });

    if (c.email === "aarav.sharma@iitd.ac.in") {
      aaravAppId = app.id;
    }

    const attempt = await prisma.assessmentAttempt.upsert({
      where: { inviteToken: c.token },
      update: reset
        ? {
            applicationId: app.id,
            status: c.stage === "OA" ? "IN_PROGRESS" : "SUBMITTED",
            expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
            score: c.oaScore,
            dsaScore: c.oaScore,
            sqlScore: c.sqlScore,
            integrityScore: c.integrityScore,
            integrityFlagsCount: c.flags,
            proctorNotice: null,
          }
        : {},
      create: {
        orgId: org.id,
        assessmentId: assessment.id,
        applicationId: app.id,
        candidateId: cand.id,
        inviteToken: c.token,
        consentAcceptedAt: new Date(Date.now() - 1000 * 60 * 50),
        startedAt: new Date(Date.now() - 1000 * 60 * 48),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        submittedAt: c.stage !== "OA" ? new Date(Date.now() - 1000 * 60 * 6) : null,
        score: c.oaScore,
        dsaScore: c.oaScore,
        sqlScore: c.sqlScore,
        mcqScore: 100,
        integrityScore: c.integrityScore,
        integrityFlagsCount: c.flags,
        status: c.stage === "OA" ? "IN_PROGRESS" : "SUBMITTED",
      },
    });

    // Seed replay snapshots for Aarav & Rohan so Code Playback works immediately
    const existingSnaps = await prisma.codeReplaySnapshot.count({
      where: { attemptId: attempt.id },
    });
    if (existingSnaps === 0 && (c.name === "Aarav Sharma" || c.name === "Rohan Verma")) {
      await prisma.codeReplaySnapshot.createMany({
        data: [
          {
            attemptId: attempt.id,
            questionId: qDsa.id,
            language: "python",
            elapsedSec: 45,
            eventLabel: "Started DSA",
            code: "from collections import Counter\nimport heapq\n\ndef topKFrequent(events, k):\n    count = Counter(events)\n",
          },
          {
            attemptId: attempt.id,
            questionId: qDsa.id,
            language: "python",
            elapsedSec: 420,
            eventLabel: "DSA O(n log k) Passed",
            code: "from collections import Counter\nimport heapq\n\ndef topKFrequent(events, k):\n    count = Counter(events)\n    heap = []\n    for eid, freq in count.items():\n        heapq.heappush(heap, (freq, eid))\n        if len(heap) > k:\n            heapq.heappop(heap)\n    return sorted([eid for _, eid in heap])\n",
          },
          {
            attemptId: attempt.id,
            questionId: qSql.id,
            language: "sql",
            elapsedSec: 1280,
            eventLabel: "SQL Window Function Passed",
            code: "WITH ranked_salaries AS (\n  SELECT d.dept_name AS department, e.name AS employee_name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY d.dept_name ORDER BY e.salary DESC) AS rank\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.id\n)\nSELECT department, employee_name, salary, rank\nFROM ranked_salaries\nWHERE rank <= 3\nORDER BY department ASC, salary DESC;",
          },
        ],
      });
    }

    // Seed realistic integrity events for flagged candidates
    const existingEvs = await prisma.integrityEvent.count({
      where: { attemptId: attempt.id },
    });
    if (existingEvs === 0 && c.flags > 0) {
      await prisma.integrityEvent.createMany({
        data: [
          {
            orgId: org.id,
            attemptId: attempt.id,
            type: "TAB_SWITCH",
            severity: "LOW",
            summary: "Browser tab lost focus for 18 seconds during Q2 (DSA)",
            payloadJson: JSON.stringify({ durationSec: 18 }),
          },
          {
            orgId: org.id,
            attemptId: attempt.id,
            type: "LARGE_PASTE",
            severity: "HIGH",
            summary: "Pasted 342 characters into editor in a single event",
            payloadJson: JSON.stringify({ chars: 342, lines: 14 }),
          },
          ...(c.flags >= 3
            ? [
                {
                  orgId: org.id,
                  attemptId: attempt.id,
                  type: "FULLSCREEN_EXIT",
                  severity: "MEDIUM",
                  summary: "Exited proctored fullscreen mode during SQL section",
                  payloadJson: JSON.stringify({ question: "Q3 SQL" }),
                },
              ]
            : []),
        ],
      });
    }
  }

  // 7. Live Demo Interview Room & Group Discussion Room (deterministic IDs)
  if (aaravAppId) {
    await prisma.interviewRoom.upsert({
      where: { id: "demo-tech-round-2" },
      update: reset
        ? {
            title: "Technical Round 2 (Aarav Sharma, SWE 2027)",
            applicationId: aaravAppId,
            jobId: job.id,
            status: "LIVE",
            activeMode: "CODE",
            activeLanguage: "python",
            activeQuestionId: qDsa.id,
          }
        : {
            title: "Technical Round 2 (Aarav Sharma, SWE 2027)",
          },
      create: {
        id: "demo-tech-round-2",
        orgId: org.id,
        applicationId: aaravAppId,
        jobId: job.id,
        type: "TECH",
        title: "Technical Round 2 (Aarav Sharma, SWE 2027)",
        activeMode: "CODE",
        activeLanguage: "python",
        activeQuestionId: qDsa.id,
        sharedCode: `from collections import Counter\nimport heapq\n\ndef topKFrequentEvents(events: list[int], k: int) -> list[int]:\n    count = Counter(events)\n\n    # Use a min-heap to keep track of top k frequent elements\n    heap = []\n    for event_id, freq in count.items():\n        heapq.heappush(heap, (freq, event_id))\n        if len(heap) > k:\n            heapq.heappop(heap)\n\n    return sorted([event_id for freq, event_id in heap])\n\nprint(topKFrequentEvents([1, 1, 1, 2, 2, 3], 2))\n`,
        status: "LIVE",
        startedAt: new Date(),
      },
    });
  }

  await prisma.interviewRoom.upsert({
    where: { id: "demo-gd-cohort-a" },
    update: reset
      ? {
          title: "Campus Group Discussion (Cohort A, 2027)",
          jobId: job.id,
          status: "LIVE",
        }
      : {
          title: "Campus Group Discussion (Cohort A, 2027)",
        },
    create: {
      id: "demo-gd-cohort-a",
      orgId: org.id,
      jobId: job.id,
      type: "GD",
      title: "Campus Group Discussion (Cohort A, 2027)",
      topic:
        "Should AI coding assistants be permitted during university exams and software engineering interviews?",
      participantsJson: JSON.stringify([
        { id: "p1", name: "Ananya Iyer", college: "IIIT Hyderabad", speakingSec: 184, score: 4.5 },
        { id: "p2", name: "Aarav Sharma", college: "IIT Delhi", speakingSec: 162, score: 4.8 },
        { id: "p3", name: "Priya Nair", college: "NIT Trichy", speakingSec: 148, score: 4.6 },
        { id: "p4", name: "Kabir Mehta", college: "DTU", speakingSec: 65, score: 3.4 },
      ]),
      status: "LIVE",
      startedAt: new Date(),
    },
  });

  // 8. Seed Audit Log
  const auditCount = await prisma.auditLog.count({ where: { orgId: org.id } });
  if (auditCount === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          orgId: org.id,
          actorId: recruiter.id,
          actorEmail: recruiter.email,
          action: "drive.created",
          targetType: "JobOpening",
          targetId: job.id,
          metadataJson: JSON.stringify({ title: job.title }),
        },
        {
          orgId: org.id,
          actorId: recruiter.id,
          actorEmail: recruiter.email,
          action: "assessment.published",
          targetType: "Assessment",
          targetId: assessment.id,
          metadataJson: JSON.stringify({ questions: 3, includesSql: true }),
        },
      ],
    });
  }

  return { org, recruiter, job, assessment };
}
