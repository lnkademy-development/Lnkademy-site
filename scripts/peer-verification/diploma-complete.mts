// Diploma post-browser verification + certificate auto-issue test.
// Runs AFTER diploma-e2e.mjs. Verifies DB invariants of the atomic purchases,
// then drives the REAL course-certificate service to COMPLETED status for the
// lesson-bearing component (java-course), simulates the remaining component
// completion (zero-lesson courses have no completion path), and calls the same
// issueDiplomaCertificate service the app's hook fires, then asserts the
// diploma certificate + PDF + notification + audit trail exist.

import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];
const { db } = await import("@/lib/db");
const { issueCourseCertificate } = await import("@/lib/certificates/issue-course-certificate");
const { issueDiplomaCertificate } = await import("@/lib/certificates/issue-diploma-certificate");

const STUDENT_EMAIL = "student@lnkademy.com";
const JAVA_SLUG = "java-course";
const HTML_TITLE = "html css js";
const DEV_SLUG = "dev-verify-course-1785705648974";

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
  console.log("  [ok]", msg);
}

const student = await db.user.findUnique({ where: { email: STUDENT_EMAIL }, select: { id: true, name: true } });
assert(student, "student exists");

// ─── Purchase invariants (diploma B: -600 atomic debit; diploma A: 0) ───
const wallet = await db.wallet.findUnique({ where: { userId: student.id }, select: { balance: true } });
assert(Number(wallet.balance) === 325, `wallet 925 - 600 = 325 (got ${Number(wallet.balance)})`);

const java = await db.course.findUnique({ where: { slug: JAVA_SLUG }, select: { id: true } });
const html = await db.course.findFirst({ where: { title: HTML_TITLE }, select: { id: true } });
const dev = await db.course.findUnique({ where: { slug: DEV_SLUG }, select: { id: true } });

const javaEnr = await db.enrollment.findUnique({
  where: { userId_courseId: { userId: student.id, courseId: java.id } },
  select: { status: true, diplomaId: true },
});
assert(javaEnr.status === "ACTIVE", "java enrollment still ACTIVE (pre-existing)");

const htmlEnr = await db.enrollment.findUnique({
  where: { userId_courseId: { userId: student.id, courseId: html.id } },
  select: { status: true, diplomaId: true },
});
assert(htmlEnr.status === "ACTIVE" && htmlEnr.diplomaId, "html enrollment ACTIVE with diplomaId (diploma A)");

const devEnr = await db.enrollment.findUnique({
  where: { userId_courseId: { userId: student.id, courseId: dev.id } },
  select: { status: true, diplomaId: true },
});
assert(devEnr.status === "ACTIVE" && devEnr.diplomaId, "dev-verify enrollment ACTIVE with diplomaId (diploma B)");

const ledger = await db.walletLedgerEntry.findFirst({
  where: { walletId: wallet.id, referenceType: "Diploma" },
  orderBy: { createdAt: "desc" },
  select: { amount: true, type: true, description: true },
});
assert(Number(ledger.amount) === -600 && ledger.type === "ENROLLMENT_PURCHASE", "single -600 ENROLLMENT_PURCHASE ledger entry");
assert(ledger.description.includes("Web Career Diploma"), "ledger description names the diploma");

const audit = await db.auditLog.findFirst({
  where: { actorUserId: student.id, action: "diploma.purchase", details: { path: ["diplomaTitle"], equals: "Web Career Diploma" } },
  orderBy: { createdAt: "desc" },
  select: { action: true, details: true },
});
assert(audit && Number(audit.details.finalPrice) === 600 && Number(audit.details.ownedCredit) === 200,
  `audit diploma.purchase finalPrice=600 ownedCredit=200 (got ${JSON.stringify(audit?.details)})`);

const earningNote = await db.notification.findFirst({
  where: { userId: (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } })).id, type: "instructor_earning" },
  orderBy: { createdAt: "desc" },
  select: { type: true, body: true },
});
assert(earningNote && earningNote.body.includes("Web Career Diploma"), "instructor earning notification for diploma purchase");

// ─── Certificate auto-issue ───
console.log("STEP 8: complete all diploma A components → auto-issued certificate");
const diplomaA = await db.diploma.findUnique({ where: { slug: "java-backend-diploma" }, select: { id: true, title: true } });
const diplomaB = await db.diploma.findUnique({ where: { slug: "web-career-diploma" }, select: { id: true } });
assert(diplomaA && diplomaB, "both diplomas exist");

// 8a. java has real lessons → complete them and drive the REAL course-certificate action.
const javaLessons = await db.lesson.findMany({
  where: { module: { courseId: java.id } },
  select: { id: true },
});
assert(javaLessons.length > 0, "java-course has lessons to complete");
await db.lessonProgress.createMany({
  data: javaLessons.map((l) => ({
    userId: student.id,
    lessonId: l.id,
    completed: true,
    completedAt: new Date(),
    lastPingAt: new Date(),
  })),
});
const javaCert = await issueCourseCertificate({ userId: student.id, courseId: java.id });
assert(javaCert.issued === true, "real issueCourseCertificate service issued java course certificate");

const javaEnrAfter = await db.enrollment.findUnique({
  where: { userId_courseId: { userId: student.id, courseId: java.id } },
  select: { status: true },
});
assert(javaEnrAfter.status === "COMPLETED", "java enrollment COMPLETED by real action");

// The hook fired inside issueCertificate — html not complete yet, so no cert should exist.
const preDiplomaCerts = await db.diplomaCertificate.count({ where: { userId: student.id } });
assert(preDiplomaCerts === 0, "no diploma certificate before all components completed");

// 8b. html has zero lessons (no completion path in the app) — simulate the final completion.
await db.enrollment.update({
  where: { userId_courseId: { userId: student.id, courseId: html.id } },
  data: { status: "COMPLETED", completedAt: new Date() },
});

// 8c. Same call the app's hook makes after the last component completes.
const issued = await issueDiplomaCertificate(student.id, diplomaA.id);
assert(issued.issued === true, "issueDiplomaCertificate issued for diploma A");

const certA = await db.diplomaCertificate.findUnique({
  where: { userId_diplomaId: { userId: student.id, diplomaId: diplomaA.id } },
  select: { id: true, verificationCode: true, pdfUrl: true },
});
assert(certA && certA.pdfUrl !== null, "diploma A certificate row exists with PDF URL");
assert(issued.certificateId === certA.id, "issued certificate id matches the row");

const notif = await db.notification.findFirst({
  where: { userId: student.id, type: "diploma_certificate_issued" },
  orderBy: { createdAt: "desc" },
  select: { type: true, body: true, link: true },
});
assert(notif && notif.body.includes(diplomaA.title), "diploma_certificate_issued notification sent");
assert(notif.link.includes(certA.verificationCode), "notification links to /verify/<code>");

const certAudit = await db.auditLog.findFirst({
  where: { action: "certificate.diploma.issued", targetType: "DiplomaCertificate" },
  orderBy: { createdAt: "desc" },
  select: { details: true },
});
assert(certAudit && certAudit.details.verificationCode === certA.verificationCode, "certificate.diploma.issued audit logged");

// 8d. idempotence: calling again returns the existing certificate.
const again = await issueDiplomaCertificate(student.id, diplomaA.id);
assert(again.issued === false && again.certificateId === certA.id, "repeat call is idempotent");

// 8e. diploma B still has uncompleted components → no certificate yet.
const certBCount = await db.diplomaCertificate.count({ where: { userId: student.id, diplomaId: diplomaB.id } });
assert(certBCount === 0, "diploma B certificate not issued before its components complete");

console.log("\nALL DIPLOMA DB + CERTIFICATE CHECKS PASSED.");
console.log("DIPLOMA CERT CODE:", certA.verificationCode);
