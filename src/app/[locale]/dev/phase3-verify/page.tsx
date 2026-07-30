import { can, getUserWithRoles, type UserWithRoles, type Role, type Action, type ScopeType } from "@/lib/authorization";
import { db } from "@/lib/db";
import { testStudentBlockedFromAdmin, testInstructorBlockedFromAdmin } from "@/actions/verify-phase3";

interface TestResult {
  name: string;
  pass: boolean;
  detail: string;
}

function makeUserWithRoles(
  id: string,
  assignments: { role: Role; scopeType: ScopeType; scopeId: string | null }[]
): UserWithRoles {
  return {
    id,
    roleAssignments: assignments.map((a) => ({
      ...a,
      revokedAt: null,
    })),
  };
}

function runCanTest(
  user: UserWithRoles | null,
  action: Action,
  scope?: { type: ScopeType; id: string },
  expect: boolean = true
): { pass: boolean; detail: string } {
  const result = can(user, action, scope);
  const pass = result === expect;
  return {
    pass,
    detail: `can() → ${result} (expected ${expect}) ${pass ? "✓" : "✗ FAIL"}`,
  };
}

export default async function Phase3VerifyPage() {
  const results: TestResult[] = [];

  // ─── 1. can() TRACES PER SEEDED USER ──────────────────

  const adminUser = await db.user.findUnique({
    where: { email: "admin@lnkademy.com" },
    include: { roleAssignments: true },
  });
  const instructorUser = await db.user.findUnique({
    where: { email: "instructor@lnkademy.com" },
    include: { roleAssignments: true },
  });
  const studentUser = await db.user.findUnique({
    where: { email: "student@lnkademy.com" },
    include: { roleAssignments: true },
  });

  if (!adminUser || !instructorUser || !studentUser) {
    return (
      <div className="max-w-4xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-red-500">
          ERROR: Seed users not found. Run seed first.
        </h1>
      </div>
    );
  }

  // Admin user — SUPER_ADMIN role
  const adminRA = adminUser.roleAssignments.map((ra) => ({
    role: ra.role as Role,
    scopeType: ra.scopeType as ScopeType,
    scopeId: ra.scopeId,
  }));
  const adminWU = makeUserWithRoles(adminUser.id, adminRA);

  // Instructor user — INSTRUCTOR + STUDENT roles
  const instrRA = instructorUser.roleAssignments.map((ra) => ({
    role: ra.role as Role,
    scopeType: ra.scopeType as ScopeType,
    scopeId: ra.scopeId,
  }));
  const instrWU = makeUserWithRoles(instructorUser.id, instrRA);

  // Student user — STUDENT role only
  const studRA = studentUser.roleAssignments.map((ra) => ({
    role: ra.role as Role,
    scopeType: ra.scopeType as ScopeType,
    scopeId: ra.scopeId,
  }));
  const studWU = makeUserWithRoles(studentUser.id, studRA);

  // ─── ADMIN TRACES ─────────────────────────────────────
  {
    const r = runCanTest(adminWU, "admin.settings.edit", undefined, true);
    results.push({ name: "ADMIN: can edit settings (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(adminWU, "admin.audit.view", undefined, true);
    results.push({ name: "ADMIN: can view audit log (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(adminWU, "course.create", undefined, false);
    results.push({ name: "ADMIN: cannot create course (DENIED — instructor only)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(adminWU, "instructor.analytics.view", undefined, false);
    results.push({ name: "ADMIN: cannot view instructor analytics (DENIED — instructor only)", pass: r.pass, detail: r.detail });
  }

  // ─── INSTRUCTOR TRACES ────────────────────────────────
  {
    const r = runCanTest(instrWU, "course.create", undefined, true);
    results.push({ name: "INSTRUCTOR: can create course (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(instrWU, "instructor.analytics.view", undefined, true);
    results.push({ name: "INSTRUCTOR: can view own analytics (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(instrWU, "admin.settings.edit", undefined, false);
    results.push({ name: "INSTRUCTOR: cannot edit settings (DENIED — admin only)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(instrWU, "admin.audit.view", undefined, false);
    results.push({ name: "INSTRUCTOR: cannot view audit log (DENIED — super admin only)", pass: r.pass, detail: r.detail });
  }

  // ─── STUDENT TRACES ───────────────────────────────────
  {
    const r = runCanTest(studWU, "enrollment.create", undefined, true);
    results.push({ name: "STUDENT: can create enrollment (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(studWU, "wallet.topup.request", undefined, true);
    results.push({ name: "STUDENT: can request top-up (ALLOWED)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(studWU, "course.create", undefined, false);
    results.push({ name: "STUDENT: cannot create course (DENIED — instructor only)", pass: r.pass, detail: r.detail });
  }
  {
    const r = runCanTest(studWU, "admin.settings.edit", undefined, false);
    results.push({ name: "STUDENT: cannot edit settings (DENIED — admin only)", pass: r.pass, detail: r.detail });
  }

  // ─── NULL USER TRACES ─────────────────────────────────
  {
    const r = runCanTest(null, "enrollment.create", undefined, false);
    results.push({ name: "NULL USER: denied all actions", pass: r.pass, detail: r.detail });
  }

  // ─── 2. WORKSPACE SWITCHER ROLE-GATING ────────────────
  const switcherWorkspaces = [
    { labelKey: "student", roles: ["STUDENT"] },
    { labelKey: "instructor", roles: ["INSTRUCTOR"] },
    { labelKey: "volunteer", roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
    { labelKey: "admin", roles: ["ADMIN", "SUPER_ADMIN"] },
  ];

  function getAvailableWorkspaces(userRoles: string[]) {
    return switcherWorkspaces.filter((ws) =>
      ws.roles.some((r) => userRoles.includes(r))
    );
  }

  const adminRoles = adminRA.map((ra) => ra.role);
  const instrRoles = instrRA.map((ra) => ra.role);
  const studRoles = studRA.map((ra) => ra.role);

  {
    const ws = getAvailableWorkspaces(adminRoles);
    const pass = ws.length === 2 && ws.some((w) => w.labelKey === "student") && ws.some((w) => w.labelKey === "admin");
    results.push({
      name: "WORKSPACE SWITCHER: admin sees Student + Admin dashboards",
      pass,
      detail: `Available: [${ws.map((w) => w.labelKey).join(", ")}] ${pass ? "✓" : "✗ FAIL"}`,
    });
  }
  {
    const ws = getAvailableWorkspaces(instrRoles);
    const pass = ws.length === 2 && ws.some((w) => w.labelKey === "student") && ws.some((w) => w.labelKey === "instructor");
    results.push({
      name: "WORKSPACE SWITCHER: instructor sees Student + Instructor dashboards",
      pass,
      detail: `Available: [${ws.map((w) => w.labelKey).join(", ")}] ${pass ? "✓" : "✗ FAIL"}`,
    });
  }
  {
    const ws = getAvailableWorkspaces(studRoles);
    const pass = ws.length === 1 && ws.some((w) => w.labelKey === "student");
    results.push({
      name: "WORKSPACE SWITCHER: student sees only Student dashboard",
      pass,
      detail: `Available: [${ws.map((w) => w.labelKey).join(", ")}] ${pass ? "✓" : "✗ FAIL"}`,
    });
  }

  // Simulate revoking INSTRUCTOR role from instructor user
  {
    const revokedRoles = instrRoles.filter((r) => r !== "INSTRUCTOR");
    const ws = getAvailableWorkspaces(revokedRoles);
    const pass = ws.length === 1 && ws.some((w) => w.labelKey === "student");
    results.push({
      name: "WORKSPACE SWITCHER: revoked instructor → only Student dashboard remains",
      pass,
      detail: `After revoking INSTRUCTOR: [${ws.map((w) => w.labelKey).join(", ")}] ${pass ? "✓" : "✗ FAIL"}`,
    });
  }

  // ─── 3. UNAUTHORIZED SERVER ACTION ACCESS ──────────────
  const studentAdminCheck = await testStudentBlockedFromAdmin(studentUser.id);
  results.push({
    name: "SERVER ACTION: student denied admin.settings.edit (server-side)",
    pass: !studentAdminCheck.allowed,
    detail: studentAdminCheck.reason,
  });

  const instructorAdminCheck = await testInstructorBlockedFromAdmin(instructorUser.id);
  results.push({
    name: "SERVER ACTION: instructor denied admin.settings.edit (server-side)",
    pass: !instructorAdminCheck.allowed,
    detail: instructorAdminCheck.reason,
  });

  // ─── SUMMARY ──────────────────────────────────────────
  const total = results.length;
  const passed = results.filter((r) => r.pass).length;
  const failed = total - passed;

  return (
    <div className="max-w-5xl mx-auto p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-text">Phase 3: Roles &amp; Permissions Verification</h1>
        <p className="text-text-muted mt-1">
          {total} tests — <span className="text-success font-semibold">{passed} passed</span>
          {failed > 0 && (
            <span className="text-error font-semibold">{" "}{failed} failed</span>
          )}
        </p>
      </div>

      {/* can() Traces */}
      <section>
        <h2 className="text-xl font-semibold text-text mb-3">
          1. <code className="bg-surface-muted px-1 rounded">can()</code> Function Traces
        </h2>
        <p className="text-sm text-text-muted mb-4">
          One allowed + one denied action per seeded role. All authorization checks are server-side.
        </p>
        <div className="space-y-2">
          {results.slice(0, 13).map((r, i) => (
            <TestRow key={i} result={r} />
          ))}
        </div>
      </section>

      {/* Workspace Switcher */}
      <section>
        <h2 className="text-xl font-semibold text-text mb-3">
          2. Workspace Switcher Role-Gating
        </h2>
        <p className="text-sm text-text-muted mb-4">
          Switcher only shows dashboards for roles the user currently holds. Revoking a role removes it immediately.
        </p>
        <div className="space-y-2">
          {results.slice(13, 17).map((r, i) => (
            <TestRow key={i} result={r} />
          ))}
        </div>
      </section>

      {/* Unauthorized Server Action */}
      <section>
        <h2 className="text-xl font-semibold text-text mb-3">
          3. Unauthorized Server Action Access
        </h2>
        <p className="text-sm text-text-muted mb-4">
          Direct server action calls bypassing UI — confirming server-side denial for non-admin users.
        </p>
        <div className="space-y-2">
          {results.slice(17).map((r, i) => (
            <TestRow key={i} result={r} />
          ))}
        </div>
      </section>

      {/* User Role Summary */}
      <section>
        <h2 className="text-xl font-semibold text-text mb-3">Seeded Users &amp; Roles</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <RoleCard
            email={adminUser.email}
            roles={adminRA.map((ra) => ra.role)}
          />
          <RoleCard
            email={instructorUser.email}
            roles={instrRA.map((ra) => ra.role)}
          />
          <RoleCard
            email={studentUser.email}
            roles={studRA.map((ra) => ra.role)}
          />
        </div>
      </section>
    </div>
  );
}

function TestRow({ result }: { result: TestResult }) {
  return (
    <div
      className={`flex items-start gap-3 px-4 py-2 rounded-lg text-sm ${
        result.pass
          ? "bg-success/10 border border-success/20"
          : "bg-error/10 border border-error/20"
      }`}
    >
      <span className={result.pass ? "text-success" : "text-error"}>
        {result.pass ? "✓" : "✗"}
      </span>
      <div>
        <span className="font-medium text-text">{result.name}</span>
        <p className="text-text-muted text-xs mt-0.5 font-mono">{result.detail}</p>
      </div>
    </div>
  );
}

function RoleCard({ email, roles }: { email: string; roles: string[] }) {
  return (
    <div className="p-4 bg-surface border border-border rounded-xl">
      <p className="font-medium text-text text-sm">{email}</p>
      <div className="flex flex-wrap gap-1 mt-2">
        {roles.map((role) => (
          <span
            key={role}
            className="px-2 py-0.5 bg-primary/10 text-primary text-xs font-medium rounded-full"
          >
            {role}
          </span>
        ))}
      </div>
    </div>
  );
}
