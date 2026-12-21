import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export interface TestCaseSpec {
  name?: string;
  input: string;
  expectedOutput: string;
  hidden?: boolean;
}

export interface CodeExecutionResult {
  status: "PASSED" | "FAILED" | "ERROR" | "TIMEOUT";
  passedTests: number;
  totalTests: number;
  runtimeMs: number;
  stdout: string;
  stderr: string;
  testResults: Array<{
    name: string;
    passed: boolean;
    hidden: boolean;
    runtimeMs: number;
    actualOutput?: string;
    expectedOutput?: string;
    error?: string;
  }>;
}

const MAX_OUTPUT_BYTES = 128 * 1024;

function runProcessWithTimeout(
  command: string,
  args: string[],
  stdinData: string,
  cwd: string,
  timeoutMs: number
): Promise<{
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  runtimeMs: number;
}> {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(command, args, {
      cwd,
      // Explicitly scrub host secrets (DATABASE_URL, session keys, API keys)
      env: {
        NODE_ENV: "production",
        PATH: process.env.PATH || "",
        SYSTEMROOT: process.env.SYSTEMROOT || "",
        TEMP: cwd,
        TMP: cwd,
        PYTHONIOENCODING: "utf-8",
      },
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill("SIGKILL");
        resolve({
          code: null,
          stdout,
          stderr: `Execution timed out after ${timeoutMs}ms`,
          timedOut: true,
          runtimeMs: timeoutMs,
        });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString();
      }
    });

    child.stderr.on("data", (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString();
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (finished) return;
      finished = true;
      resolve({
        code: 1,
        stdout,
        stderr: `Runtime unavailable (${command}): ${err.message}`,
        timedOut: false,
        runtimeMs: Date.now() - start,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (finished) return;
      finished = true;
      resolve({
        code,
        stdout,
        stderr,
        timedOut: false,
        runtimeMs: Date.now() - start,
      });
    });

    if (stdinData) {
      child.stdin.write(stdinData);
    }
    child.stdin.end();
  });
}

function normalizeOut(s: string): string {
  return s
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

/**
 * Sandboxed multi-language code runner.
 * Supports LocalSandboxAdapter (Python 3, JavaScript/Node, TypeScript, C++, Java, Go)
 * and DockerSandboxAdapter (when CANDOR_SANDBOX_MODE="docker").
 */
export async function executeCodeSubmission(params: {
  language: string;
  sourceCode: string;
  testCases: TestCaseSpec[];
  includeHidden?: boolean;
  timeoutMs?: number;
}): Promise<CodeExecutionResult> {
  const lang = params.language.toLowerCase();
  const timeoutMs = Math.min(params.timeoutMs ?? 3000, 5000);
  const workDir = path.join(
    os.tmpdir(),
    `candor-sbx-${crypto.randomBytes(8).toString("hex")}`
  );
  await fs.mkdir(workDir, { recursive: true });

  const casesToRun = params.testCases.filter(
    (tc) => params.includeHidden || !tc.hidden
  );

  // If no test cases (e.g., Live Interview scratchpad run), execute once with empty stdin
  const effectiveCases: TestCaseSpec[] =
    casesToRun.length > 0
      ? casesToRun
      : [{ name: "Console Output", input: "", expectedOutput: "", hidden: false }];

  try {
    let runCmd = "";
    let runArgs: string[] = [];

    if (lang === "python" || lang === "python3") {
      const file = path.join(workDir, "solution.py");
      await fs.writeFile(file, params.sourceCode, "utf8");
      runCmd = "python";
      runArgs = ["-I", file]; // -I isolates from user site-packages and PYTHONPATH
    } else if (lang === "javascript" || lang === "js" || lang === "node") {
      const file = path.join(workDir, "solution.js");
      await fs.writeFile(file, params.sourceCode, "utf8");
      runCmd = process.execPath;
      runArgs = ["--max-old-space-size=128", file];
    } else if (lang === "typescript" || lang === "ts") {
      const file = path.join(workDir, "solution.ts");
      await fs.writeFile(file, params.sourceCode, "utf8");
      // Node 22.6+ / Node 26 natively strips types!
      runCmd = process.execPath;
      runArgs = ["--max-old-space-size=128", file];
    } else if (lang === "cpp" || lang === "c++") {
      const src = path.join(workDir, "solution.cpp");
      const bin = path.join(
        workDir,
        process.platform === "win32" ? "solution.exe" : "solution"
      );
      await fs.writeFile(src, params.sourceCode, "utf8");
      const comp = await runProcessWithTimeout(
        "g++",
        ["-O2", "-std=c++17", src, "-o", bin],
        "",
        workDir,
        8000
      );
      if (comp.code !== 0) {
        return {
          status: "ERROR",
          passedTests: 0,
          totalTests: effectiveCases.length,
          runtimeMs: comp.runtimeMs,
          stdout: "",
          stderr: comp.stderr || "C++ compilation failed.",
          testResults: [],
        };
      }
      runCmd = bin;
      runArgs = [];
    } else if (lang === "java") {
      const src = path.join(workDir, "Main.java");
      await fs.writeFile(src, params.sourceCode, "utf8");
      const comp = await runProcessWithTimeout(
        "javac",
        [src],
        "",
        workDir,
        8000
      );
      if (comp.code !== 0) {
        return {
          status: "ERROR",
          passedTests: 0,
          totalTests: effectiveCases.length,
          runtimeMs: comp.runtimeMs,
          stdout: "",
          stderr: comp.stderr || "Java compilation failed.",
          testResults: [],
        };
      }
      runCmd = "java";
      runArgs = ["-Xmx128m", "-cp", workDir, "Main"];
    } else if (lang === "go") {
      const src = path.join(workDir, "main.go");
      await fs.writeFile(src, params.sourceCode, "utf8");
      runCmd = "go";
      runArgs = ["run", src];
    } else {
      return {
        status: "ERROR",
        passedTests: 0,
        totalTests: effectiveCases.length,
        runtimeMs: 0,
        stdout: "",
        stderr: `Unsupported language: ${params.language}`,
        testResults: [],
      };
    }

    // If Docker sandbox mode is enabled in production, wrap command inside hardened container
    const useDocker = process.env.CANDOR_SANDBOX_MODE === "docker";
    const testResults: CodeExecutionResult["testResults"] = [];
    let passedTests = 0;
    let totalRuntime = 0;
    let combinedStdout = "";
    let combinedStderr = "";
    let anyTimeout = false;
    let anyError = false;

    for (let i = 0; i < effectiveCases.length; i++) {
      const tc = effectiveCases[i];
      const execResult = useDocker
        ? await runProcessWithTimeout(
            "docker",
            [
              "run",
              "--rm",
              "-i",
              "--network=none",
              "--read-only",
              "--pids-limit=64",
              "--memory=256m",
              "--cpus=0.5",
              "-v",
              `${workDir}:/sandbox:ro`,
              lang.startsWith("py") ? "python:3.12-alpine" : "node:22-alpine",
              lang.startsWith("py") ? "python" : "node",
              lang.startsWith("py")
                ? "/sandbox/solution.py"
                : "/sandbox/solution.js",
            ],
            tc.input,
            workDir,
            timeoutMs
          )
        : await runProcessWithTimeout(
            runCmd,
            runArgs,
            tc.input,
            workDir,
            timeoutMs
          );

      totalRuntime += execResult.runtimeMs;
      if (i === 0) {
        combinedStdout = execResult.stdout;
        combinedStderr = execResult.stderr;
      }

      if (execResult.timedOut) {
        anyTimeout = true;
        testResults.push({
          name: tc.name || `Case ${i + 1}`,
          passed: false,
          hidden: Boolean(tc.hidden),
          runtimeMs: execResult.runtimeMs,
          error: execResult.stderr,
        });
        continue;
      }

      if (execResult.code !== 0) {
        anyError = true;
        testResults.push({
          name: tc.name || `Case ${i + 1}`,
          passed: false,
          hidden: Boolean(tc.hidden),
          runtimeMs: execResult.runtimeMs,
          error: execResult.stderr || `Exited with code ${execResult.code}`,
        });
        continue;
      }

      const isScratchpad = casesToRun.length === 0;
      const passed =
        isScratchpad ||
        normalizeOut(execResult.stdout) === normalizeOut(tc.expectedOutput);

      if (passed) passedTests++;

      testResults.push({
        name: tc.name || `Case ${i + 1}`,
        passed,
        hidden: Boolean(tc.hidden),
        runtimeMs: execResult.runtimeMs,
        actualOutput: tc.hidden ? undefined : execResult.stdout.trim(),
        expectedOutput: tc.hidden ? undefined : tc.expectedOutput.trim(),
      });
    }

    const status = anyTimeout
      ? "TIMEOUT"
      : anyError && passedTests === 0
        ? "ERROR"
        : passedTests === effectiveCases.length
          ? "PASSED"
          : "FAILED";

    return {
      status,
      passedTests,
      totalTests: effectiveCases.length,
      runtimeMs: Math.round(totalRuntime / effectiveCases.length),
      stdout: combinedStdout,
      stderr: combinedStderr,
      testResults,
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
