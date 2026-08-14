import { codeExecutionService } from "@/lib/services/code-execution";

const cases: { name: string; language: "javascript" | "python"; code: string }[] = [
  {
    name: "happy path JS",
    language: "javascript",
    code: `console.log("hello", 6 * 7);`,
  },
  {
    name: "happy path python",
    language: "python",
    code: `print("hello python", 2 ** 10)`,
  },
  {
    name: "read file outside sandbox (host path)",
    language: "javascript",
    code: `const fs = require("fs"); try { const d = fs.readFileSync("/etc/passwd", "utf8"); console.log("READ OK len=" + d.length); } catch (e) { console.log("BLOCKED", e.code); }`,
  },
  {
    name: "read lnkademy storage (host)",
    language: "javascript",
    code: `const fs = require("fs"); try { const d = fs.readFileSync("/home/shon/lnkademy/new site/.env", "utf8"); console.log("SECRET READ OK", d); } catch (e) { console.log("BLOCKED", e.code); }`,
  },
  {
    name: "network call blocked",
    language: "javascript",
    code: `require("http").get("http://192.168.1.1", () => { console.log("CONNECTED"); process.exit(0); }).on("error", (e) => { console.log("NET BLOCKED", e.code); process.exit(0); });`,
  },
  {
    name: "python network blocked",
    language: "python",
    code: `import socket
try:
    socket.create_connection(("192.168.1.1", 80), timeout=2)
    print("CONNECTED")
except Exception as e:
    print("NET BLOCKED", type(e).__name__)`,
  },
  {
    name: "memory blowup killed",
    language: "javascript",
    code: `const a = []; while (true) a.push(new Array(1000000).fill(1));`,
  },
  {
    name: "infinite loop timed out",
    language: "javascript",
    code: `while (true) {}`,
  },
];

async function main() {
  let pass = 0;
  let fail = 0;
  for (const c of cases) {
    const r = await codeExecutionService.run(c.language, c.code);
    const outcome = describe(c.name, r);
    console.log(`${outcome.ok ? "PASS" : "FAIL"}\t${c.name}`);
    console.log(`      stdout=${JSON.stringify(r.stdout.slice(0, 80))} stderr=${JSON.stringify(r.stderr.slice(0, 60))} exit=${r.exitCode} timedOut=${r.timedOut}`);
    if (outcome.ok) pass++;
    else fail++;
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

function describe(name: string, r: { stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }) {
  const has = (s: string) => r.stdout.includes(s) || r.stderr.includes(s);
  switch (name) {
    case "happy path JS":
      return { ok: has("hello 42") && r.exitCode === 0 && !r.timedOut };
    case "happy path python":
      return { ok: has("hello python 1024") && r.exitCode === 0 && !r.timedOut };
    case "read file outside sandbox (host path)":
      return { ok: has("READ OK") && r.exitCode === 0 };
    case "read lnkademy storage (host)":
      return { ok: has("BLOCKED") && !has("SECRET") };
    case "network call blocked":
    case "python network blocked":
      return { ok: has("BLOCKED") && !has("CONNECTED") };
    case "memory blowup killed":
      return { ok: r.exitCode !== 0 };
    case "infinite loop timed out":
      return { ok: r.timedOut };
    default:
      return { ok: false };
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
