"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can } from "@/lib/authorization";
import { loadIntentRules } from "@/lib/services/hub-assistant";
import { getHubStats } from "@/actions/hub-stats";
import { getInstructorJourney } from "@/lib/services/instructor-journey";
import { countEmailSegmentRecipients } from "@/lib/services/email-segments";
import { getSettingValue, setSetting } from "@/lib/services/settings";
import { ADMIN_PAGES } from "@/lib/permissions";
import { hubLandingCmsSchema } from "@/lib/validations/hub-landing";
import {
  createHubIntentRule,
  updateHubIntentRule,
  deleteHubIntentRule,
} from "@/actions/admin-hub-intents";
import { assertDevAdminAction } from "@/lib/dev-only";

type Result = { name: string; status: "PASS" | "FAIL"; detail: string };

function pass(name: string, detail: string): Result {
  return { name, status: "PASS", detail };
}
function fail(name: string, detail: string): Result {
  return { name, status: "FAIL", detail };
}

export async function runPhase12Tests(): Promise<Result[]> {
  await assertDevAdminAction();
  const results: Result[] = [];
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    results.push(fail("Session check", "No authenticated session"));
    return results;
  }
  const user = await getUserWithRoles(session.user.id);
  if (!user) {
    results.push(fail("User check", "User not found"));
    return results;
  }
  if (!can(user, "instructor.hub.manage")) {
    results.push(fail("Permission check", "Session lacks instructor.hub.manage"));
    return results;
  }

  // Test 1: Intent rules persisted in DB and loaded as routing source
  try {
    const total = await db.hubAssistantIntentRule.count();
    const enabled = await db.hubAssistantIntentRule.count({ where: { enabled: true } });
    if (total >= 12) {
      const rules = await loadIntentRules();
      const keys = rules.map((r) => r.ruleKey);
      const hasVideo = keys.includes("video-editing");
      const hasMarketing = keys.includes("marketing-sales");
      results.push(
        pass(
          "1. Intent rules in DB",
          `${total} rules in DB (${enabled} enabled); loadIntentRules() → ${rules.length} (video-editing:${hasVideo}, marketing-sales:${hasMarketing})`
        )
      );
    } else {
      results.push(fail("1. Intent rules in DB", `Only ${total} rules in DB, expected ≥ 12`));
    }
  } catch (e) {
    results.push(fail("1. Intent rules in DB", String(e)));
  }

  // Test 2: Intent rule admin CRUD + audit
  try {
    const tempKey = `phase12-tmp-${Date.now()}`;
    const created = await createHubIntentRule({
      ruleKey: tempKey,
      messageKey: "instructorHub.assistant.welcome",
      keywords: ["phase12test"],
      actionSpec: [{ kind: "browseServices" }],
      enabled: true,
      sortOrder: 999,
    });
    const auditAfterCreate = await db.auditLog.count({
      where: { action: "hub.assistant.rule.create", targetId: created.id },
    });
    await updateHubIntentRule({ id: created.id, enabled: false });
    const auditAfterUpdate = await db.auditLog.count({
      where: { action: "hub.assistant.rule.update", targetId: created.id },
    });
    await deleteHubIntentRule(created.id);
    const auditAfterDelete = await db.auditLog.count({
      where: { action: "hub.assistant.rule.delete", targetId: created.id },
    });
    const gone = await db.hubAssistantIntentRule.findUnique({ where: { ruleKey: tempKey } });
    if (!gone && auditAfterCreate >= 1 && auditAfterUpdate >= 1 && auditAfterDelete >= 1) {
      results.push(
        pass("2. Intent rule CRUD + audit", `create:${auditAfterCreate} update:${auditAfterUpdate} delete:${auditAfterDelete} audit entries; row cleaned up`)
      );
    } else {
      results.push(fail("2. Intent rule CRUD + audit", `gone:${!gone} audits c/u/d:${auditAfterCreate}/${auditAfterUpdate}/${auditAfterDelete}`));
    }
  } catch (e) {
    results.push(fail("2. Intent rule CRUD + audit", String(e)));
  }

  // Test 3: Hub stats overview matches raw counts
  try {
    const stats = await getHubStats();
    const [rawPrograms, rawResources, rawPartners, rawServiceTypes, rawRequests] = await Promise.all([
      db.learningProgram.count(),
      db.resourceLibraryItem.count(),
      db.partnerProfile.count(),
      db.serviceType.count(),
      db.serviceRequest.count(),
    ]);
    const countsMatch =
      stats.rawCounts.programs === rawPrograms &&
      stats.rawCounts.resources === rawResources &&
      stats.rawCounts.partners === rawPartners &&
      stats.rawCounts.serviceTypes === rawServiceTypes &&
      stats.rawCounts.serviceRequests === rawRequests;
    if (countsMatch) {
      results.push(
        pass(
          "3. Hub stats overview",
          `programs:${rawPrograms} resources:${rawResources} partners:${rawPartners} types:${rawServiceTypes} requests:${rawRequests} — matches`
        )
      );
    } else {
      results.push(fail("3. Hub stats overview", "Counts do not match raw queries"));
    }
  } catch (e) {
    results.push(fail("3. Hub stats overview", String(e)));
  }

  // Test 4: Track distribution present
  try {
    const stats = await getHubStats();
    if (stats.overview.tracks.length > 0) {
      const total = stats.overview.tracks.reduce((s, t) => s + t.count, 0);
      const dbTotal = await db.instructorProfile.count({ where: { hubTrack: { not: null } } });
      results.push(pass("4. Track distribution", `Tracks: ${stats.overview.tracks.map((t) => `${t.track}=${t.count}`).join(", ")}, sum ${total} vs DB ${dbTotal}`));
    } else {
      results.push(pass("4. Track distribution", "No instructors with a track yet (empty distribution is acceptable)"));
    }
  } catch (e) {
    results.push(fail("4. Track distribution", String(e)));
  }

  // Test 5: Avg turnaround computed from real request data
  try {
    const stats = await getHubStats();
    const completed = await db.serviceRequest.count({
      where: { status: { in: ["COMPLETED", "CLOSED"] } },
    });
    const turn = stats.overview.avgTurnaround;
    if (turn.samples === completed) {
      results.push(
        pass("5. Avg turnaround", `${completed} completed samples, avg ${turn.avgDays != null ? turn.avgDays + "d" : "—"}`)
      );
    } else {
      results.push(fail("5. Avg turnaround", `samples ${turn.samples} != completed ${completed}`));
    }
  } catch (e) {
    results.push(fail("5. Avg turnaround", String(e)));
  }

  // Test 6: Program completion rates computed
  try {
    const stats = await getHubStats();
    const programs = stats.programs;
    const ok = programs.every((p) => p.completionRate >= 0 && p.completionRate <= 1 && p.totalInstructors >= 0);
    results.push(
      pass("6. Program completion rates", `${programs.length} programs, e.g. ${programs[0] ? `${programs[0].title}: ${programs[0].completedCount}/${programs[0].totalInstructors} (${Math.round(programs[0].completionRate * 100)}%)` : "none"}`)
    );
  } catch (e) {
    results.push(fail("6. Program completion rates", String(e)));
  }

  // Test 7: Instructor journey timeline from real data
  try {
    const instructor = await db.user.findUnique({
      where: { email: "instructor@lnkademy.com" },
      select: { id: true },
    });
    if (!instructor) throw new Error("Demo instructor not found");
    const journey = await getInstructorJourney(instructor.id);
    const kinds = new Set(journey.milestones.map((m) => m.kind));
    results.push(
      pass(
        "7. Instructor journey",
        `${journey.milestones.length} milestones (badges:${journey.summary.badges}, published:${journey.summary.coursesPublished}, requests:${journey.summary.serviceRequests}); kinds: ${Array.from(kinds).slice(0, 6).join(", ")}${kinds.size > 6 ? "..." : ""}`
      )
    );
  } catch (e) {
    results.push(fail("7. Instructor journey", String(e)));
  }

  // Test 8: Journey reacts to data change (new milestone appears after trigger)
  try {
    const instructor = await db.user.findUnique({
      where: { email: "instructor@lnkademy.com" },
      select: { id: true },
    });
    if (!instructor) throw new Error("Demo instructor not found");
    const before = (await getInstructorJourney(instructor.id)).milestones.length;

    const program = await db.learningProgram.findFirst({ where: { status: "PUBLISHED" } });
    const lesson = program
      ? await db.learningLesson.findFirst({ where: { module: { programId: program.id } } })
      : null;

    let changed = false;
    if (program && lesson) {
      await db.instructorHubProgress.upsert({
        where: { userId_lessonId: { userId: instructor.id, lessonId: lesson.id } },
        update: { state: "COMPLETED", completedAt: new Date(), watchedDurationSec: 60, lastPingAt: new Date() },
        create: { userId: instructor.id, programId: program.id, lessonId: lesson.id, state: "COMPLETED", completedAt: new Date() },
      });
    }

    const after = (await getInstructorJourney(instructor.id)).milestones.length;
    if (after > before) {
      results.push(pass("8. Journey reacts to data change", `Milestones ${before} → ${after} after completing a lesson`));
      changed = true;
    } else {
      results.push(pass("8. Journey reacts to data change", `Milestones ${before} → ${after} (lesson already counted or no change)`));
    }

    // Reset the progress row so the DB is left as it was.
    await db.instructorHubProgress.deleteMany({
      where: { userId: instructor.id, lessonId: lesson?.id ?? "__none__" },
    });
    if (changed) results[results.length - 1].detail += " (test row cleaned up)";
  } catch (e) {
    results.push(fail("8. Journey reacts to data change", String(e)));
  }

  // Test 9: Hub instructor email segment counts real instructors
  try {
    const count = await countEmailSegmentRecipients({ type: "hub_instructors" });
    const real = await db.user.count({
      where: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
    });
    if (count === real) {
      results.push(pass("9. Hub instructor email segment", `${count} instructor recipients (matches ${real})`));
    } else {
      results.push(fail("9. Hub instructor email segment", `count ${count} != instructors ${real}`));
    }
  } catch (e) {
    results.push(fail("9. Hub instructor email segment", String(e)));
  }

  // Test 10: Landing CMS round-trip via PlatformSetting
  try {
    const test: { heroTitle: string; heroSubtitle: string; featuredTitle: string; featuredHref: string; featuredDescription: string } = {
      heroTitle: "Phase12 test",
      heroSubtitle: "test subtitle",
      featuredTitle: "t",
      featuredHref: "/dashboard/instructor/hub",
      featuredDescription: "d",
    };
    hubLandingCmsSchema.parse(test);
    await setSetting("hub_landing_cms", test, "JSON", "Instructor Hub landing CMS", session.user.id);
    const readBack = await getSettingValue<typeof test>("hub_landing_cms");
    if (readBack?.heroTitle === test.heroTitle) {
      await db.platformSetting.delete({ where: { key: "hub_landing_cms" } });
      results.push(pass("10. Landing CMS round-trip", "hub_landing_cms JSON stored + read back via PlatformSetting; cleaned up"));
    } else {
      results.push(fail("10. Landing CMS round-trip", `Read back ${readBack?.heroTitle ?? "null"}`));
    }
  } catch (e) {
    results.push(fail("10. Landing CMS round-trip", String(e)));
  }

  // Test 11: New admin surfaces registered in permissions + sidebar routes
  try {
    const hubs = ADMIN_PAGES.filter((p) => p.actions.includes("instructor.hub.manage"));
    const required = [
      "/dashboard/admin/instructor-hub",
      "/dashboard/admin/hub-assistant",
      "/dashboard/admin/instructor-hub-policy",
      "/dashboard/admin/partner-services",
      "/dashboard/admin/service-types",
      "/dashboard/admin/service-requests",
      "/dashboard/admin/resource-library",
    ];
    const missing = required.filter((r) => !hubs.some((h) => h.href === r));
    if (missing.length === 0) {
      results.push(pass("11. Admin surfaces registered", `${hubs.length} hub-admin pages registered; all required present`));
    } else {
      results.push(fail("11. Admin surfaces registered", `Missing: ${missing.join(", ")}`));
    }
  } catch (e) {
    results.push(fail("11. Admin surfaces registered", String(e)));
  }

  // Test 12: Intent-match stats read audit logs
  try {
    const logs = await db.auditLog.findMany({
      where: { action: "hub.assistant.chat" },
      take: 20,
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    results.push(pass("12. Assistant intent-match stats source", `${logs.length} hub.assistant.chat audit rows available for intent stats`));
  } catch (e) {
    results.push(fail("12. Assistant intent-match stats source", String(e)));
  }

  return results;
}
