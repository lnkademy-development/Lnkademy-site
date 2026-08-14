import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type CodeLanguage = "javascript" | "python";

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

export interface CodeExecutionService {
  run(language: CodeLanguage, code: string, stdin?: string): Promise<CodeExecutionResult>;
}

const EXECUTION_TIMEOUT_MS = 5000;
const MAX_OUTPUT_CHARS = 60_000;

const IMAGES: Record<CodeLanguage, string> = {
  javascript: "node:22-alpine",
  python: "python:3.13-alpine",
};

const INTERPRETERS: Record<CodeLanguage, string> = {
  javascript: "node",
  python: "python3",
};

const FILES: Record<CodeLanguage, string> = {
  javascript: "main.js",
  python: "main.py",
};

/**
 * Sandboxed code execution backend. Runs student code inside a dedicated
 * ephemeral Docker container with hard resource limits and zero network:
 *   --network none    no outbound/inbound traffic, no host access
 *   --memory / --cpus hard CPU + memory caps (OOM kills the container)
 *   --pids-limit      blocks fork bombs / runaway process spawning
 *   --user 65534      unprivileged user inside the container
 *   -v tmpdir:/workspace only the caller-owned temp dir is mounted — the host
 *   filesystem, app secrets, DB credentials and lnkademy infra are never
 *   reachable from inside the sandbox.
 * Every run gets a fresh throwaway container + workdir, removed on exit.
 */
class DockerCodeExecutionService implements CodeExecutionService {
  async run(
    language: CodeLanguage,
    code: string,
    stdin: string = ""
  ): Promise<CodeExecutionResult> {
    const workdir = mkdtempSync(join(tmpdir(), "lnk-code-"));
    const fileName = FILES[language];
    // The container runs as uid 65534 (nobody); make the throwaway dir + source
    // readable by it. Per-run dir, deleted on exit — world access is safe.
    chmodSync(workdir, 0o777);
    writeFileSync(join(workdir, fileName), code, { mode: 0o644 });

    const name = `lnk-code-${randomUUID().slice(0, 10)}`;
    const args = [
      "run",
      "--rm",
      "--name",
      name,
      "--network",
      "none",
      "--memory",
      "256m",
      "--cpus",
      "1",
      "--pids-limit",
      "64",
      "--user",
      "65534:65534",
      "-i",
      "-v",
      `${workdir}:/workspace`,
      "-w",
      "/workspace",
      IMAGES[language],
      INTERPRETERS[language],
      `/workspace/${fileName}`,
    ];

    return new Promise<CodeExecutionResult>((resolve) => {
      let child;
      try {
        child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
      } catch (err) {
        cleanup(workdir);
        resolve({ stdout: "", stderr: String(err), exitCode: null, timedOut: false });
        return;
      }

      let stdout = "";
      let stderr = "";
      let timedOut = false;

      const appendCapped = (target: () => string, set: (v: string) => void, chunk: string) => {
        if (target().length < MAX_OUTPUT_CHARS) {
          set(target() + chunk.slice(0, MAX_OUTPUT_CHARS - target().length));
        }
      };

      child.stdout!.on("data", (d) => appendCapped(() => stdout, (v) => (stdout = v), d.toString()));
      child.stderr!.on("data", (d) => appendCapped(() => stderr, (v) => (stderr = v), d.toString()));

      child.stdin!.write(stdin);
      child.stdin!.end();

      const timer = setTimeout(() => {
        timedOut = true;
        spawn("docker", ["kill", name], { stdio: "ignore" }).unref();
      }, EXECUTION_TIMEOUT_MS);

      child.on("error", (err) => {
        clearTimeout(timer);
        cleanup(workdir);
        resolve({ stdout, stderr: stderr || String(err), exitCode: null, timedOut });
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        cleanup(workdir);
        resolve({ stdout, stderr, exitCode: code, timedOut });
      });
    });
  }
}

function cleanup(workdir: string) {
  try {
    rmSync(workdir, { recursive: true, force: true });
  } catch {
    // best-effort temp cleanup
  }
}

export const codeExecutionService: CodeExecutionService = new DockerCodeExecutionService();
