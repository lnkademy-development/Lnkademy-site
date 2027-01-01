/**
 * Standalone worker service.
 *
 *   npm run worker
 *
 * Runs the BullMQ workers in their own process, separate from the web app, so
 * the process that serves pages carries no queue work and adding web instances
 * does not add workers. Requires the same env as the app (DATABASE_URL,
 * REDIS_URL, and whatever the job handlers need).
 *
 * The entrypoint turns workers on for itself, because running them is the whole
 * job; set WORKERS_ENABLED=false to make it refuse instead.
 */
import "dotenv/config";
import { startWorkers, stopWorkers, workersEnabled } from "./lib/jobs";

// Running the workers is this process's whole job, so an unset or empty
// WORKERS_ENABLED means "on" here (the web app defaults to off). An explicit
// falsey value is honoured and the process refuses instead of starting.
const configured = (process.env.WORKERS_ENABLED ?? "").trim();
if (configured === "") {
  process.env.WORKERS_ENABLED = "true";
}
if (!workersEnabled()) {
  console.error(
    `[worker] WORKERS_ENABLED="${configured}" is a falsey value, so this process will not run workers. Unset it or set it to true.`
  );
  process.exit(1);
}

const started = startWorkers();
const live = started.filter((entry) => entry.worker !== null);

if (live.length === 0) {
  console.error("[worker] no worker started; check REDIS_URL and the errors above.");
  process.exit(1);
}

console.log(
  `[worker] ready (pid ${process.pid}, queues: ${live.map((entry) => entry.name).join(", ")})`
);

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[worker] ${signal} received, closing ${started.length} workers`);
  await stopWorkers(started);
  console.log("[worker] closed");
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
