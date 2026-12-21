export interface EligibilityRules {
  minCgpa?: number;
  maxBacklogs?: number;
  allowedGradYears?: number[];
  allowedBranches?: string[];
  requireResume?: boolean;
}

export interface EligibilityInput {
  cgpa?: number | null;
  activeBacklogs?: number | null;
  gradYear?: number | null;
  branch?: string | null;
  hasResume?: boolean;
}

export interface EligibilityResult {
  status: "ELIGIBLE" | "INELIGIBLE" | "REVIEW";
  passedChecks: string[];
  failedChecks: string[];
  notes: string;
}

export function evaluateEligibility(
  input: EligibilityInput,
  rules: EligibilityRules
): EligibilityResult {
  const passedChecks: string[] = [];
  const failedChecks: string[] = [];

  if (typeof rules.minCgpa === "number") {
    if (typeof input.cgpa === "number" && input.cgpa >= rules.minCgpa) {
      passedChecks.push(`CGPA threshold met (≥ ${rules.minCgpa})`);
    } else if (typeof input.cgpa === "number") {
      failedChecks.push(`CGPA ${input.cgpa} below minimum ${rules.minCgpa}`);
    } else {
      failedChecks.push("CGPA not provided");
    }
  }

  if (typeof rules.maxBacklogs === "number") {
    const backlogs = input.activeBacklogs ?? 0;
    if (backlogs <= rules.maxBacklogs) {
      passedChecks.push(
        rules.maxBacklogs === 0
          ? "0 Active Backlogs verified"
          : `Backlogs (${backlogs}) within limit (≤ ${rules.maxBacklogs})`
      );
    } else {
      failedChecks.push(
        `Active backlogs (${backlogs}) exceeds maximum (${rules.maxBacklogs})`
      );
    }
  }

  if (rules.allowedGradYears && rules.allowedGradYears.length > 0) {
    if (input.gradYear && rules.allowedGradYears.includes(input.gradYear)) {
      passedChecks.push(`${input.gradYear} Graduation Cohort`);
    } else {
      failedChecks.push(
        `Graduation year ${input.gradYear ?? "N/A"} outside allowed (${rules.allowedGradYears.join(", ")})`
      );
    }
  }

  if (rules.allowedBranches && rules.allowedBranches.length > 0) {
    const branchLower = (input.branch || "").toLowerCase();
    const ok = rules.allowedBranches.some((b) =>
      branchLower.includes(b.toLowerCase())
    );
    if (ok) {
      passedChecks.push(`Branch eligible (${input.branch})`);
    } else {
      failedChecks.push(`Branch "${input.branch || "N/A"}" requires manual review`);
    }
  }

  if (rules.requireResume) {
    if (input.hasResume) {
      passedChecks.push("Verified Resume attached");
    } else {
      failedChecks.push("Resume missing");
    }
  }

  const status = failedChecks.length === 0 ? "ELIGIBLE" : "INELIGIBLE";
  const notes =
    failedChecks.length === 0
      ? passedChecks.join(" · ")
      : failedChecks.join(" · ");

  return { status, passedChecks, failedChecks, notes };
}

/**
 * RFC-4180 compliant CSV parser for Google Forms exports and recruiter sheets.
 */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    if (line.every((v) => !v)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = line[idx] ?? "";
    });
    out.push(obj);
  }
  return out;
}

export function mapGoogleFormRow(raw: Record<string, string>) {
  const find = (patterns: RegExp[]): string => {
    for (const [k, v] of Object.entries(raw)) {
      if (patterns.some((p) => p.test(k)) && v.trim()) return v.trim();
    }
    return "";
  };

  const name = find([/^full\s*name/i, /^name$/i, /student\s*name/i, /candidate/i]);
  const email = find([/email/i]);
  const phone = find([/phone/i, /mobile/i, /contact/i]);
  const college = find([/college/i, /university/i, /institute/i, /school/i]);
  const degree = find([/degree/i, /program/i]);
  const branch = find([/branch/i, /major/i, /department/i, /stream/i]);
  const gradYearStr = find([/grad/i, /passing\s*year/i, /batch/i, /cohort/i]);
  const cgpaStr = find([/cgpa/i, /gpa/i, /aggregate/i]);
  const tenthStr = find([/10th/i, /tenth/i]);
  const twelfthStr = find([/12th/i, /twelfth/i]);
  const backlogsStr = find([/backlog/i, /arrear/i]);
  const skillsStr = find([/skill/i, /tech/i]);
  const githubUrl = find([/github/i]);
  const linkedinUrl = find([/linkedin/i]);

  return {
    name,
    email: email.toLowerCase(),
    phone: phone || null,
    college: college || null,
    degree: degree || "B.Tech",
    branch: branch || null,
    gradYear: gradYearStr ? parseInt(gradYearStr, 10) || null : null,
    cgpa: cgpaStr ? parseFloat(cgpaStr) || null : null,
    tenthPct: tenthStr ? parseFloat(tenthStr) || null : null,
    twelfthPct: twelfthStr ? parseFloat(twelfthStr) || null : null,
    activeBacklogs: backlogsStr ? parseInt(backlogsStr, 10) || 0 : 0,
    skills: skillsStr
      ? skillsStr
          .split(/[,;|]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    githubUrl: githubUrl || null,
    linkedinUrl: linkedinUrl || null,
  };
}
