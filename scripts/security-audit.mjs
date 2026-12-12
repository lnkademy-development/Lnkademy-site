#!/usr/bin/env node
/**
 * Dependency security gate.
 *
 * `npm audit` is run without contacting any application service and without
 * secrets. The repository currently cannot upgrade several transitive
 * dependencies, so the gate compares findings against a checked-in baseline of
 * known high/critical advisories. It fails when a NEW high or critical advisory
 * appears, which keeps CI honest instead of hiding audit failures.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const baselinePath = path.join(
  process.cwd(),
  ".github",
  "security-audit-baseline.json"
);

let baseline;
try {
  baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
} catch (error) {
  console.error(`[security-audit] Cannot read ${baselinePath}:`, error.message);
  process.exit(1);
}

const isWindows = process.platform === "win32";
const npmCli = process.env.npm_execpath;
const command = npmCli ? process.execPath : isWindows ? "npm.cmd" : "npm";
const args = npmCli
  ? [npmCli, "audit", "--omit=dev", "--json"]
  : ["audit", "--omit=dev", "--json"];
const result = spawnSync(command, args, {
  encoding: "utf8",
  // A direct .cmd invocation needs a shell; `npm run` supplies npm_execpath
  // and avoids that path entirely.
  shell: !npmCli && isWindows,
  maxBuffer: 64 * 1024 * 1024,
});

if (result.error) {
  console.error("[security-audit] Failed to run npm audit:", result.error.message);
  process.exit(1);
}

let report;
try {
  const firstBrace = result.stdout.indexOf("{");
  if (firstBrace < 0) throw new Error("no JSON object");
  report = JSON.parse(result.stdout.slice(firstBrace));
} catch {
  console.error(
    "[security-audit] npm audit did not return JSON. This usually means the registry was unreachable; failing instead of skipping the check."
  );
  if (result.stderr) console.error(result.stderr.trim());
  process.exit(1);
}

const findings = new Map();
for (const [name, vulnerability] of Object.entries(report.vulnerabilities ?? {})) {
  for (const via of vulnerability.via ?? []) {
    if (
      via &&
      typeof via === "object" &&
      (via.severity === "high" || via.severity === "critical")
    ) {
      findings.set(via.source, {
        package: name,
        severity: via.severity,
        title: via.title,
        url: via.url,
      });
    }
  }
}

const known = new Set(
  (baseline.knownAdvisories ?? []).map((advisory) => advisory.source)
);
const unknown = [...findings.entries()].filter(
  ([source]) => !known.has(source)
);

const totals = report.metadata?.vulnerabilities ?? {};
console.log(
  `[security-audit] total=${totals.total ?? "?"} critical=${totals.critical ?? "?"} high=${totals.high ?? "?"} moderate=${totals.moderate ?? "?"} low=${totals.low ?? "?"}`
);
console.log(
  `[security-audit] high/critical advisories=${findings.size} accepted-baseline=${findings.size - unknown.length} new=${unknown.length}`
);

if (unknown.length > 0) {
  console.error("[security-audit] New high/critical advisories detected:");
  for (const [source, advisory] of unknown) {
    console.error(
      `  - ${advisory.package} (${advisory.severity}) ${advisory.title ?? ""} ${advisory.url ?? `source=${source}`}`
    );
  }
  console.error(
    "[security-audit] Upgrade the dependency, or explicitly add the advisory to .github/security-audit-baseline.json with a documented reason."
  );
  process.exit(1);
}

console.log(
  "[security-audit] No new high/critical advisories beyond the accepted baseline."
);
