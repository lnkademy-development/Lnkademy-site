import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];
const { db } = await import("@/lib/db");

const student = await db.user.findUnique({ where: { email: "student@lnkademy.com" }, select: { id: true } });
const inst = await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } });

const diplomas = await db.diploma.findMany({ select: { id: true, slug: true, title: true } });
console.log("diplomas to delete:", JSON.stringify(diplomas));
for (const d of diplomas) {
  await db.diplomaCourse.deleteMany({ where: { diplomaId: d.id } });
  await db.diplomaCertificate.deleteMany({ where: { diplomaId: d.id } });
  await db.enrollment.updateMany({ where: { userId: student!.id, diplomaId: d.id }, data: { diplomaId: null } });
  await db.walletLedgerEntry.deleteMany({ where: { referenceType: "Diploma", referenceId: d.id } });
  await db.auditLog.deleteMany({ where: { action: "diploma.purchase", targetId: d.id } });
  await db.diploma.delete({ where: { id: d.id } });
}

if (student) {
  const wallet = await db.wallet.findUnique({ where: { userId: student.id } });
  if (wallet) {
    await db.walletLedgerEntry.deleteMany({ where: { walletId: wallet.id, type: "ENROLLMENT_PURCHASE" } });
    await db.wallet.update({ where: { id: wallet.id }, data: { balance: 925 } });
  }
  const htmlDev = await db.course.findMany({ where: { instructorId: inst!.id, slug: { in: ["html-css-js", "dev-verify-course-1785705648974", "dev-verify-course-1785705655760"] } }, select: { id: true } });
  await db.enrollment.deleteMany({ where: { userId: student.id, courseId: { in: htmlDev.map(c => c.id) } } });
  const java = await db.course.findUnique({ where: { slug: "java-course" }, select: { id: true } });
  if (java) {
    await db.enrollment.updateMany({ where: { userId: student.id, courseId: java.id }, data: { status: "ACTIVE", diplomaId: null, completedAt: null } });
    const javaLessons = await db.lesson.findMany({ where: { module: { courseId: java.id } }, select: { id: true } });
    await db.lessonProgress.deleteMany({ where: { userId: student.id, lessonId: { in: javaLessons.map(l => l.id) } } });
    await db.certificate.deleteMany({ where: { userId: student.id, courseId: java.id } });
  }
  await db.diplomaCertificate.deleteMany({ where: { userId: student.id } });
  await db.notification.deleteMany({
    where: {
      userId: { in: [student.id, inst!.id] },
      OR: [{ type: "diploma_certificate_issued" }, { type: "instructor_earning" }, { type: "certificate_issued" }],
    },
  });
  await db.auditLog.deleteMany({ where: { actorUserId: student.id, action: { in: ["certificate.issued", "certificate.diploma.issued"] } } });
  if (inst) await db.notification.deleteMany({ where: { userId: inst.id, type: "instructor_earning", body: { contains: "diploma" } } });
}
console.log("reset complete");
const s2 = await db.user.findUnique({ where: { email: "student@lnkademy.com" }, select: { id: true, wallet: { select: { balance: true } } } });
const enr = await db.enrollment.findMany({ where: { userId: s2!.id }, select: { courseId: true, status: true, diplomaId: true } });
console.log("wallet:", s2?.wallet?.balance, "enrollments:", JSON.stringify(enr));
await db.$disconnect();
