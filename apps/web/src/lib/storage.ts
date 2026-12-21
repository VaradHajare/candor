import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { get as getBlob, put as putBlob } from "@vercel/blob";

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export interface StoredFileMeta {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export function isBlobStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function getStorageRoot(): string {
  if (process.env.VERCEL === "1" && !process.env.CANDOR_STORAGE_DIR) {
    return "/tmp/candor-uploads";
  }
  const configured = process.env.CANDOR_STORAGE_DIR || "./uploads";
  return path.resolve(process.cwd(), configured);
}

/**
 * Validates file magic bytes so malicious executables renamed to .pdf/.docx are rejected.
 */
export function validateResumeBuffer(
  buffer: Buffer,
  fileName: string,
  declaredMime: string
): { ok: true; mimeType: string; ext: string } | { ok: false; error: string } {
  if (buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > MAX_RESUME_BYTES) {
    return { ok: false, error: "Resume exceeds the 5 MB limit." };
  }

  const lower = fileName.toLowerCase();
  const isPdfMagic = buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  const isZipMagic =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);

  if (lower.endsWith(".pdf") || declaredMime === "application/pdf") {
    if (!isPdfMagic) {
      return {
        ok: false,
        error: "Invalid PDF signature. Please upload a genuine PDF file.",
      };
    }
    return { ok: true, mimeType: "application/pdf", ext: ".pdf" };
  }

  if (
    lower.endsWith(".docx") ||
    declaredMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    if (!isZipMagic) {
      return {
        ok: false,
        error: "Invalid DOCX signature. Please upload a valid Word document.",
      };
    }
    return {
      ok: true,
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ext: ".docx",
    };
  }

  return {
    ok: false,
    error: "Only PDF (.pdf) and Word (.docx) resumes are supported.",
  };
}

export async function saveTenantResume(
  orgId: string,
  originalName: string,
  mimeType: string,
  buffer: Buffer
): Promise<StoredFileMeta> {
  const validation = validateResumeBuffer(buffer, originalName, mimeType);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const safeOrg = orgId.replace(/[^a-zA-Z0-9_-]/g, "");
  const randomId = crypto.randomBytes(12).toString("hex");
  const safeBase = path
    .basename(originalName)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);
  const storageKey = `${safeOrg}/${randomId}_${safeBase}`;

  if (isBlobStorageEnabled()) {
    const uploaded = await putBlob(storageKey, buffer, {
      access: "private",
      contentType: validation.mimeType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    return {
      storageKey: uploaded.pathname,
      fileName: safeBase,
      mimeType: validation.mimeType,
      sizeBytes: buffer.length,
    };
  }

  const fullPath = path.join(getStorageRoot(), storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);

  return {
    storageKey,
    fileName: safeBase,
    mimeType: validation.mimeType,
    sizeBytes: buffer.length,
  };
}

export async function readTenantResume(
  orgId: string,
  storageKey: string
): Promise<{ buffer: Buffer; provider: "vercel-blob" | "local" }> {
  const safeOrg = orgId.replace(/[^a-zA-Z0-9_-]/g, "");
  // Prevent path traversal and cross-tenant file reads
  if (!storageKey.startsWith(`${safeOrg}/`) || storageKey.includes("..")) {
    throw new Error("Forbidden storage access");
  }

  if (isBlobStorageEnabled()) {
    const result = await getBlob(storageKey, {
      access: "private",
      useCache: false,
    });
    if (result && result.statusCode === 200 && result.stream) {
      const arrayBuf = await new Response(result.stream).arrayBuffer();
      return {
        buffer: Buffer.from(arrayBuf),
        provider: "vercel-blob",
      };
    }
  }

  const primaryPath = path.join(getStorageRoot(), storageKey);
  try {
    const buf = await fs.readFile(primaryPath);
    return { buffer: buf, provider: "local" };
  } catch {
    const bundledPath = path.resolve(process.cwd(), "uploads", storageKey);
    const buf = await fs.readFile(bundledPath);
    return { buffer: buf, provider: "local" };
  }
}

/**
 * Generates a minimal valid PDF buffer containing candidate academic & resume text
 * for demo seeding and testing.
 */
export function buildSamplePdfBuffer(lines: string[]): Buffer {
  const escaped = lines.map((line) =>
    line.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
  );
  const streamLines = [
    "BT",
    "/F1 16 Tf",
    "50 760 Td",
    `(${escaped[0] || "Candidate Resume"}) Tj`,
    "/F1 10 Tf",
    "0 -24 Td",
    ...escaped.slice(1).flatMap((l) => [`(${l}) Tj`, "0 -16 Td"]),
    "ET",
  ].join("\n");

  const objects: string[] = [];
  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj");
  objects.push("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj");
  objects.push(
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj"
  );
  objects.push(
    `4 0 obj << /Length ${Buffer.byteLength(streamLines, "utf8")} >> stream\n${streamLines}\nendstream endobj`
  );
  objects.push(
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj"
  );

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj + "\n";
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}
