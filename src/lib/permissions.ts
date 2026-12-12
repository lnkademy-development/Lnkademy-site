export type Role =
  | "STUDENT"
  | "INSTRUCTOR"
  | "INSTRUCTOR_ASSOCIATE"
  | "AFFILIATE"
  | "VOLUNTEER"
  | "COMMITTEE_HEAD"
  | "COMMITTEE_VICE_HEAD"
  | "HEAD_OF_VOLUNTEERS"
  | "ADMIN"
  | "SUPER_ADMIN";

export type ScopeType = "GLOBAL" | "COURSE" | "COMMITTEE";

export type Action =
  // Course
  | "course.create"
  | "course.edit"
  | "course.publish"
  | "course.unpublish"
  | "course.archive"
  | "course.view.draft"
  | "course.view.byOwner"
  // Enrollment
  | "enrollment.create"
  | "enrollment.approve"
  | "enrollment.reject"
  | "enrollment.view"
  // Wallet
  | "wallet.topup.request"
  | "wallet.topup.approve"
  | "wallet.topup.reject"
  | "wallet.credit.admin"
  | "wallet.debit.admin"
  | "wallet.view.own"
  | "wallet.view.any"
  // Payout
  | "payout.request"
  | "payout.approve"
  | "payout.reject"
  | "payout.process"
  // Instructor
  | "instructor.apply"
  | "instructor.application.review"
  | "instructor.hub.manage"
  | "provider.apply"
  | "instructor.analytics.view"
  | "instructor.earnings.view"
  | "instructor.assistant.appoint"
  // Affiliate
  | "affiliate.apply"
  | "affiliate.application.review"
  | "affiliate.program.manage"
  // Admin
  | "admin.settings.edit"
  | "admin.users.manage"
  | "admin.audit.view"
  |   "admin.homepage.edit"
  | "admin.sponsored.edit"
  | "admin.promo.manage"
  | "admin.committee.manage"
  | "admin.badges.manage"
  | "admin.sitePages.manage"
  | "certificate.template.manage"
  | "certificate.pdf.regenerate"
  // Volunteer
  | "volunteer.task.create"
  | "volunteer.task.assign"
  | "volunteer.task.complete"
  | "volunteer.task.edit"
  | "volunteer.task.delete"
  | "volunteer.points.award"
  | "volunteer.points.view"
  | "committee.create"
  | "committee.edit"
  | "committee.delete"
  | "committee.member.approve"
  | "committee.member.remove"
  | "committee.view.all"
  | "committee.member.add"
  | "volunteer.register"
  | "ambassador.manage"
  | "volunteer.certificate.issue"
  // Notification
  | "notification.view.own"
  | "notification.send.admin"
  // Announcements (popup / modal + banner)
  | "announcement.manage"
  | "announcement.view"
  // Certificate
  | "certificate.issue"
  | "certificate.view.own"
  | "certificate.verify"
  | "certificate.hub.issue"
  | "certificate.hub.view.own"
  // Discussion
  | "discussion.message.create"
  | "discussion.message.pin"
  | "discussion.message.delete"
  // Submission & Review
  | "submission.create"
  | "submission.view"
  | "review.create"
  | "review.view"
  | "review.report"
  | "review.config.manage"
  | "review.report.resolve"
  | "rubric.manage"
  // Learning
  | "lesson.read"
  | "lesson.complete"
  // AI
  | "ai.assistant.use"
  // Profile
  | "profile.edit"
  // Commission & Financial Policy
  | "commission.manage"
  | "promo.pricing.manage"
  | "promo.purchase.create"
  | "promo.purchase.approve"
  | "promo.purchase.reject"
  // Advertising (Prompt 8)
  | "advertising.plan.manage"
  | "advertising.purchase.create"
  | "advertising.purchase.approve"
  | "advertising.purchase.reject"
  | "advertising.plan.view"
  // Super Admin
  | "superadmin.admin.manage"
  | "superadmin.audit.export"
  | "superadmin.reports.generate"
  | "superadmin.analytics.view"
  | "superadmin.certificates.registry"
  | "superadmin.volunteer.oversight"
  // Feature Flags (Prompt C)
  | "featureflag.manage"
  // Blog (Prompt F)
  | "blog.manage";

export interface UserWithRoles {
  id: string;
  roleAssignments: {
    role: Role;
    scopeType: ScopeType;
    scopeId: string | null;
    revokedAt: Date | null;
  }[];
}

/**
 * The platform rule "every account is a Student first" makes STUDENT an
 * implicit baseline for every active account rather than a grantable role.
 * Helpers below treat STUDENT as always-present so student-scoped actions
 * and routes work for instructors, admins, volunteers, etc.
 */
export const IMPLICIT_BASELINE_ROLES: readonly Role[] = ["STUDENT"];

const ROLE_HIERARCHY: Record<Role, number> = {
  STUDENT: 0,
  INSTRUCTOR: 1,
  INSTRUCTOR_ASSOCIATE: 1,
  AFFILIATE: 1,
  VOLUNTEER: 1,
  COMMITTEE_VICE_HEAD: 2,
  COMMITTEE_HEAD: 3,
  HEAD_OF_VOLUNTEERS: 4,
  ADMIN: 5,
  SUPER_ADMIN: 6,
};

const ACTION_ROLE_MAP: Record<Action, { roles: Role[]; requireScope?: ScopeType }> = {
  "course.create": { roles: ["INSTRUCTOR"] },
  "course.edit": { roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"], requireScope: "COURSE" },
  "course.publish": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "course.unpublish": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "course.archive": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"], requireScope: "COURSE" },
  "course.view.draft": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },
  "course.view.byOwner": { roles: ["INSTRUCTOR"] },

  "enrollment.create": { roles: ["STUDENT"] },
  "enrollment.approve": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "enrollment.reject": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "enrollment.view": { roles: ["STUDENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },

  "wallet.topup.request": { roles: ["STUDENT", "INSTRUCTOR", "VOLUNTEER", "AFFILIATE"] },
  "wallet.topup.approve": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "wallet.topup.reject": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "wallet.credit.admin": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "wallet.debit.admin": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "wallet.view.own": { roles: ["STUDENT", "INSTRUCTOR", "VOLUNTEER", "AFFILIATE"] },
  "wallet.view.any": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },

  "payout.request": { roles: ["INSTRUCTOR", "AFFILIATE"] },
  "payout.approve": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "payout.reject": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "payout.process": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },

  "instructor.apply": { roles: ["STUDENT"] },
  "instructor.application.review": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "instructor.hub.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "provider.apply": { roles: ["STUDENT"] },
  "instructor.analytics.view": { roles: ["INSTRUCTOR"] },
  "instructor.earnings.view": { roles: ["INSTRUCTOR"] },
  "instructor.assistant.appoint": { roles: ["INSTRUCTOR"], requireScope: "COURSE" },
  // Affiliate
  "affiliate.apply": { roles: ["STUDENT"] },
  "affiliate.application.review": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
  "affiliate.program.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },

  "admin.settings.edit": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "admin.users.manage": {
    roles: ["ADMIN", "SUPER_ADMIN"],
    requireScope: "GLOBAL",
  },
  "admin.audit.view": { roles: ["SUPER_ADMIN"] },
  "admin.homepage.edit": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "admin.sponsored.edit": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "admin.promo.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "admin.committee.manage": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "admin.badges.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "admin.sitePages.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "certificate.template.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "certificate.pdf.regenerate": {
    roles: ["ADMIN", "SUPER_ADMIN"],
    requireScope: "GLOBAL",
  },

  "volunteer.task.create": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "volunteer.task.assign": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "volunteer.task.complete": { roles: ["VOLUNTEER"], requireScope: "COMMITTEE" },
  "volunteer.task.edit": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "volunteer.task.delete": { roles: ["COMMITTEE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "volunteer.points.award": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "volunteer.points.view": { roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "committee.create": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "committee.edit": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "committee.delete": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "committee.member.approve": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "committee.member.remove": { roles: ["COMMITTEE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "committee.view.all": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "committee.member.add": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"], requireScope: "COMMITTEE" },
  "volunteer.register": { roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "ambassador.manage": { roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
  "volunteer.certificate.issue": { roles: ["COMMITTEE_HEAD", "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },

  "notification.view.own": { roles: ["STUDENT", "INSTRUCTOR", "VOLUNTEER", "AFFILIATE", "ADMIN", "SUPER_ADMIN"] },
  "notification.send.admin": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "announcement.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "announcement.view": { roles: ["STUDENT", "INSTRUCTOR", "VOLUNTEER", "AFFILIATE", "ADMIN", "SUPER_ADMIN"] },

  "certificate.issue": { roles: ["STUDENT"] },
  "certificate.view.own": { roles: ["STUDENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },
  "certificate.verify": { roles: ["STUDENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },
  "certificate.hub.issue": { roles: ["INSTRUCTOR"] },
  "certificate.hub.view.own": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },

  "discussion.message.create": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "VOLUNTEER", "ADMIN", "SUPER_ADMIN"] },
  "discussion.message.pin": { roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },
  "discussion.message.delete": { roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },

  "submission.create": { roles: ["STUDENT"] },
  "submission.view": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },
  "review.create": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  "review.view": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },
  "review.report": { roles: ["STUDENT"] },
  "review.config.manage": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },
  "review.report.resolve": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },
  "rubric.manage": { roles: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] },

  "lesson.read": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },
  "lesson.complete": { roles: ["STUDENT"] },

  "ai.assistant.use": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "ADMIN", "SUPER_ADMIN"] },

  "profile.edit": { roles: ["STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "VOLUNTEER", "AFFILIATE", "ADMIN", "SUPER_ADMIN"] },

  "commission.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "promo.pricing.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "promo.purchase.create": { roles: ["INSTRUCTOR"] },
  "promo.purchase.approve": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "promo.purchase.reject": { roles: ["ADMIN", "SUPER_ADMIN"] },

  "advertising.plan.manage": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "advertising.plan.view": { roles: ["ADMIN", "SUPER_ADMIN", "INSTRUCTOR"] },
  "advertising.purchase.create": { roles: ["INSTRUCTOR"] },
  "advertising.purchase.approve": { roles: ["ADMIN", "SUPER_ADMIN"] },
  "advertising.purchase.reject": { roles: ["ADMIN", "SUPER_ADMIN"] },

  "superadmin.admin.manage": { roles: ["SUPER_ADMIN"] },
  "superadmin.audit.export": { roles: ["SUPER_ADMIN"] },
  "superadmin.reports.generate": { roles: ["SUPER_ADMIN"] },
  "superadmin.analytics.view": { roles: ["SUPER_ADMIN"] },
  "superadmin.certificates.registry": { roles: ["SUPER_ADMIN"] },
  "superadmin.volunteer.oversight": { roles: ["SUPER_ADMIN"] },
  "featureflag.manage": { roles: ["SUPER_ADMIN"] },
  // Blog administration is global: scoped ADMIN assignments must not inherit it.
  "blog.manage": { roles: ["ADMIN", "SUPER_ADMIN"], requireScope: "GLOBAL" },
};

export interface AdminPage {
  href: string;
  label: string;
  actions: Action[];
}

export const SUPER_ADMIN_ONLY_ACTIONS: Action[] = [
  "admin.audit.view",
  "superadmin.reports.generate",
  "superadmin.analytics.view",
];

export const ADMIN_PAGES: AdminPage[] = [
  { href: "/dashboard/admin", label: "Admin Home", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/approval-queue", label: "Approval Queue", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/topup-requests", label: "Top-up Requests", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/payment-methods", label: "Payment Methods", actions: ["admin.settings.edit"] },
  { href: "/dashboard/admin/users", label: "User Management", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/courses", label: "Course Management", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/commission", label: "Commission", actions: ["commission.manage"] },
  { href: "/dashboard/admin/instructor-applications", label: "Instructor Applications", actions: ["instructor.application.review"] },
  { href: "/dashboard/admin/instructor-hub-policy", label: "Instructor Hub Policy", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/instructor-intake", label: "Instructor Intake Questions", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/instructor-hub", label: "Instructor Hub Overview", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/hub-assistant", label: "Hub Assistant Rules", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/instructor-hub-programs", label: "Instructor Hub Programs", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/partner-services", label: "Partner Services", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/provider-applications", label: "Provider Applications", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/service-types", label: "Service Types", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/service-requests", label: "Service Requests", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/resource-library", label: "Resource Library", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/payouts", label: "Payouts", actions: ["payout.approve"] },
  { href: "/dashboard/admin/certificates", label: "Certificates", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/affiliates", label: "Affiliates", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/volunteer-oversight", label: "Volunteer Oversight", actions: ["committee.view.all"] },
  { href: "/dashboard/admin/promo-codes", label: "Promo Codes", actions: ["admin.promo.manage"] },
  { href: "/dashboard/admin/homepage-editor", label: "Homepage Editor", actions: ["admin.homepage.edit"] },
  { href: "/dashboard/admin/sponsored-pricing", label: "Sponsored Pricing", actions: ["admin.sponsored.edit"] },
  { href: "/dashboard/admin/committees", label: "Committees", actions: ["admin.committee.manage"] },
  { href: "/dashboard/admin/direct-credit", label: "Wallet Adjustment", actions: ["wallet.credit.admin", "wallet.debit.admin"] },
  { href: "/dashboard/admin/badges", label: "Instructor Badges", actions: ["admin.badges.manage"] },
  { href: "/dashboard/admin/certificate-templates", label: "Certificate Templates", actions: ["certificate.template.manage"] },
  { href: "/dashboard/admin/site-pages", label: "Site Pages", actions: ["admin.sitePages.manage"] },
  { href: "/dashboard/admin/dynamic-forms", label: "Dynamic Forms", actions: ["admin.sitePages.manage"] },
  { href: "/dashboard/admin/footer-editor", label: "Footer Editor", actions: ["admin.sitePages.manage"] },
  { href: "/dashboard/admin/nav-config", label: "Navigation", actions: ["admin.sitePages.manage"] },
  { href: "/dashboard/admin/newsletter", label: "Newsletter", actions: ["admin.sitePages.manage"] },
  { href: "/dashboard/admin/blog", label: "Blog", actions: ["blog.manage"] },
  { href: "/dashboard/admin/advertising-plans", label: "Advertising Plans", actions: ["advertising.plan.manage"] },
  { href: "/dashboard/admin/advertising-purchases", label: "Advertising Purchases", actions: ["advertising.purchase.approve"] },
  { href: "/dashboard/admin/settings", label: "Settings", actions: ["admin.audit.view"] },
  { href: "/dashboard/admin/ai-pricing", label: "AI Pricing Rules", actions: ["admin.audit.view"] },
  { href: "/dashboard/admin/feature-flags", label: "Feature Flags", actions: ["featureflag.manage"] },
  { href: "/dashboard/admin/enrollments", label: "Enrollments", actions: ["admin.users.manage"] },
  { href: "/dashboard/admin/reported-reviews", label: "Reported Peer Reviews", actions: ["review.report.resolve"] },
  { href: "/dashboard/admin/organizations", label: "Organizations", actions: ["instructor.hub.manage"] },
  { href: "/dashboard/admin/send-notification", label: "Send Notification", actions: ["notification.send.admin"] },
  { href: "/dashboard/admin/announcements", label: "Announcements", actions: ["announcement.manage"] },
  { href: "/dashboard/admin/announcement-bar", label: "Announcement Bar", actions: ["announcement.manage"] },
  { href: "/dashboard/admin/support-requests", label: "Support Requests", actions: ["admin.sitePages.manage"] },
];

// Core operational admin pages guaranteed to any ADMIN by virtue of the role,
// without needing an explicit AdminPageGrant row. Super-Admin-exclusive pages
// (admin-management, audit-log, reports, analytics, settings, financial-policy)
// remain grant-gated.
export const ADMIN_DEFAULT_PAGES: string[] = [
  "/dashboard/admin",
  "/dashboard/admin/approval-queue",
  "/dashboard/admin/topup-requests",
  "/dashboard/admin/users",
  "/dashboard/admin/courses",
  "/dashboard/admin/instructor-applications",
  "/dashboard/admin/payouts",
  "/dashboard/admin/promo-codes",
  "/dashboard/admin/advertising-purchases",
  "/dashboard/admin/reported-reviews",
];

export function isSuperAdmin(user: UserWithRoles | null): boolean {
  if (!user) return false;
  return user.roleAssignments.some(
    (ra) => ra.role === "SUPER_ADMIN" && ra.revokedAt === null
  );
}

export function canAdminPage(
  user: UserWithRoles | null,
  page: string,
  pageGrants: string[] = []
): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (!hasRole(user, "ADMIN")) return false;

  // Default admin pages carry platform-wide authority, so only a GLOBAL ADMIN
  // assignment receives them implicitly. A COURSE/COMMITTEE-scoped ADMIN must
  // be explicitly granted the page, and the Server Action boundary still
  // enforces the action's own scope. This stops a scoped assignment from
  // silently inheriting every default admin surface.
  if (ADMIN_DEFAULT_PAGES.includes(page)) {
    const isGlobalAdmin = user.roleAssignments.some(
      (ra) => ra.role === "ADMIN" && ra.scopeType === "GLOBAL" && ra.revokedAt === null
    );
    return isGlobalAdmin || pageGrants.includes(page);
  }
  return pageGrants.includes(page);
}

export function can(
  user: UserWithRoles | null,
  action: Action,
  resourceScope?: { type: ScopeType; id: string }
): boolean {
  if (!user) return false;

  const activeRoles = user.roleAssignments.filter(
    (ra) => ra.revokedAt === null
  );

  if (activeRoles.length === 0) return false;

  const actionConfig = ACTION_ROLE_MAP[action];
  if (!actionConfig) return false;

  // STUDENT is an implicit baseline: every active account may act as a
  // student (enroll, complete lessons, submit, earn certificates, apply).
  const effectiveRoles = new Set([
    ...activeRoles.map((ra) => ra.role),
    ...IMPLICIT_BASELINE_ROLES,
  ]);

  const hasMatchingRole = actionConfig.roles.some((r) => effectiveRoles.has(r));

  if (!hasMatchingRole) return false;

  // Global-only actions must not be satisfiable by a scoped assignment, even
  // if a caller supplies a matching resourceScope. This includes platform-wide
  // financial/enrollment permissions; COURSE/COMMITTEE scope behavior below is
  // unchanged.
  if (actionConfig.requireScope === "GLOBAL") {
    return activeRoles.some(
      (ra) => actionConfig.roles.includes(ra.role) && ra.scopeType === "GLOBAL"
    );
  }

  if (actionConfig.requireScope && resourceScope) {
    const hasScope = activeRoles.some(
      (ra) =>
        actionConfig.roles.includes(ra.role) &&
        ra.scopeType === resourceScope.type &&
        (ra.scopeType === "GLOBAL" || ra.scopeId === resourceScope.id)
    );
    return hasScope;
  }

  if (actionConfig.requireScope && !resourceScope) {
    const hasGlobalScope = activeRoles.some(
      (ra) =>
        actionConfig.roles.includes(ra.role) && ra.scopeType === "GLOBAL"
    );
    return hasGlobalScope;
  }

  // No explicit scope requirement. Reaching this point previously granted the
  // action to any assignment whose role matched — including a COURSE/COMMITTEE
  // scoped ADMIN, which leaked platform-wide authority. Keep SUPER_ADMIN
  // unrestricted, require a GLOBAL ADMIN assignment for ADMIN-role actions, and
  // preserve every non-ADMIN role (and the implicit STUDENT baseline).
  const satisfiedByNonAdminRole = actionConfig.roles.some(
    (role) => role !== "ADMIN" && role !== "SUPER_ADMIN" && effectiveRoles.has(role)
  );
  if (satisfiedByNonAdminRole) return true;

  return activeRoles.some(
    (ra) =>
      actionConfig.roles.includes(ra.role) &&
      (ra.role === "SUPER_ADMIN" ||
        (ra.role === "ADMIN" && ra.scopeType === "GLOBAL"))
  );
}

export function getUserHighestRole(user: UserWithRoles): Role | null {
  const activeRoles = user.roleAssignments.filter(
    (ra) => ra.revokedAt === null
  );

  if (activeRoles.length === 0) return null;

  let highest: Role | null = null;
  let highestLevel = -1;

  for (const ra of activeRoles) {
    const level = ROLE_HIERARCHY[ra.role] ?? 0;
    if (level > highestLevel) {
      highestLevel = level;
      highest = ra.role;
    }
  }

  return highest;
}

export function getUserRoles(user: UserWithRoles): Role[] {
  const activeRoles = user.roleAssignments.filter(
    (ra) => ra.revokedAt === null
  );

  return [...new Set(activeRoles.map((ra) => ra.role))];
}

export function hasRole(user: UserWithRoles, role: Role): boolean {
  // STUDENT is the implicit baseline for every active account.
  if (role === "STUDENT") {
    return user.roleAssignments.some((ra) => ra.revokedAt === null);
  }
  return user.roleAssignments.some(
    (ra) => ra.role === role && ra.revokedAt === null
  );
}

export function hasAnyRole(user: UserWithRoles, roles: Role[]): boolean {
  return user.roleAssignments.some(
    (ra) => roles.includes(ra.role) && ra.revokedAt === null
  );
}

export function isScopedTo(
  user: UserWithRoles,
  role: Role,
  scopeType: ScopeType,
  scopeId: string
): boolean {
  return user.roleAssignments.some(
    (ra) =>
      ra.role === role &&
      ra.scopeType === scopeType &&
      ra.scopeId === scopeId &&
      ra.revokedAt === null
  );
}
