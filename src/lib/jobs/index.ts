/**
 * Background workers.
 *
 * Every worker here runs BullMQ. Queue work belongs to exactly one process, so
 * nothing starts implicitly on import any more: a process opts in with
 * WORKERS_ENABLED=true, and the intended owner is the standalone worker service
 * (`npm run worker`, src/worker.ts).
 *
 * Why it is opt-in: while these modules started themselves on import, every web
 * process carried queue work it should not, and each extra app instance added
 * another set of workers racing over the same queues and re-registering the
 * periodic sweeps on every boot.
 */
import type { Worker } from "bullmq";
import { getRecommendationWorker } from "./recommendations";
import { getAdvertisingBlastWorker } from "./advertising-blast";
import { getAdvertisingExpiryWorker } from "./advertising-expiry";
import { getEmailCampaignWorker } from "./email-campaigns";
import { getStudyReminderWorker } from "./study-reminders";

export type WorkerEntry = {
  /** Queue name, for logging. */
  name: string;
  start: () => Worker | null;
};

export const WORKER_REGISTRY: WorkerEntry[] = [
  { name: "recommendations", start: getRecommendationWorker },
  { name: "advertising-blast", start: getAdvertisingBlastWorker },
  { name: "advertising-expiry", start: getAdvertisingExpiryWorker },
  { name: "email-campaign", start: getEmailCampaignWorker },
  { name: "study-reminder", start: getStudyReminderWorker },
];

/**
 * Whether this process should run the workers. Off unless the environment says
 * otherwise, so the web process never starts them by accident.
 */
export function workersEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.WORKERS_ENABLED ?? "").trim().toLowerCase();
  return raw === "true" || raw === "1" || raw === "yes";
}

export type StartedWorker = { name: string; worker: Worker | null };

/**
 * Start every registered worker in this process. Idempotent per process: each
 * factory returns its existing instance on a second call.
 */
export function startWorkers(): StartedWorker[] {
  const started: StartedWorker[] = [];
  for (const entry of WORKER_REGISTRY) {
    let worker: Worker | null = null;
    try {
      worker = entry.start();
    } catch (error) {
      console.error(`[workers] ${entry.name} failed to start:`, error);
    }
    started.push({ name: entry.name, worker });
  }
  const live = started.filter((entry) => entry.worker !== null).map((entry) => entry.name);
  console.log(
    `[workers] started ${live.length}/${WORKER_REGISTRY.length}${live.length ? `: ${live.join(", ")}` : ""}`
  );
  return started;
}

/** Close every worker this process started. */
export async function stopWorkers(started: StartedWorker[]): Promise<void> {
  await Promise.all(
    started.map(async ({ name, worker }) => {
      if (!worker) return;
      try {
        await worker.close();
      } catch (error) {
        console.error(`[workers] ${name} failed to close cleanly:`, error);
      }
    })
  );
}
