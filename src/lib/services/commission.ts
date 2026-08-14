import { db } from "@/lib/db";

export type CommissionScopeType = "GLOBAL" | "INSTRUCTOR" | "REFERRAL" | "AFFILIATE";

export interface CommissionRateResult {
  rate: number;
  scope: CommissionScopeType;
  ruleId: string;
  effectiveFrom: Date;
}

/**
 * Resolves the effective commission rate for a given scope at a given point in time.
 * Precedence: INSTRUCTOR override > REFERRAL > GLOBAL.
 * Always returns the most recently created active rule for the resolved scope.
 * Historical correctness: pass `asOf` to get the rate that was effective at that time.
 */
export async function resolveCommissionRate(
  scope: CommissionScopeType,
  instructorId?: string,
  asOf: Date = new Date()
): Promise<CommissionRateResult> {
  const where: Record<string, unknown> = {
    scope,
    effectiveFrom: { lte: asOf },
    OR: [
      { effectiveTo: null },
      { effectiveTo: { gt: asOf } },
    ],
  };

  if (scope === "INSTRUCTOR" && instructorId) {
    where.instructorId = instructorId;
  } else if (scope !== "INSTRUCTOR") {
    where.instructorId = null;
  }

  const rule = await db.commissionRule.findFirst({
    where,
    orderBy: { effectiveFrom: "desc" },
  });

  if (!rule) {
    throw new Error(`No active commission rule found for scope ${scope}`);
  }

  return {
    rate: Number(rule.rate),
    scope: rule.scope as CommissionScopeType,
    ruleId: rule.id,
    effectiveFrom: rule.effectiveFrom,
  };
}

/**
 * Resolves the commission rate for a specific transaction.
 * Precedence: INSTRUCTOR override (if exists) > REFERRAL (if referred) > GLOBAL.
 * Returns the rate and which scope was used.
 */
export async function resolveTransactionCommission(
  instructorId: string,
  isReferral: boolean,
  asOf: Date = new Date()
): Promise<{ rate: number; scope: CommissionScopeType; ruleId: string }> {
  // Try INSTRUCTOR override first
  try {
    const instructorRate = await resolveCommissionRate("INSTRUCTOR", instructorId, asOf);
    return { rate: instructorRate.rate, scope: "INSTRUCTOR", ruleId: instructorRate.ruleId };
  } catch {
    // No instructor-specific rule, continue
  }

  // Try REFERRAL if this is a referred enrollment
  if (isReferral) {
    try {
      const referralRate = await resolveCommissionRate("REFERRAL", undefined, asOf);
      return { rate: referralRate.rate, scope: "REFERRAL", ruleId: referralRate.ruleId };
    } catch {
      // No referral rule, fall through to GLOBAL
    }
  }

  // Fall back to GLOBAL
  const globalRate = await resolveCommissionRate("GLOBAL", undefined, asOf);
  return { rate: globalRate.rate, scope: "GLOBAL", ruleId: globalRate.ruleId };
}

/**
 * Creates a new commission rule. Ends any existing active rule for the same scope+instructor.
 */
export async function createCommissionRule(params: {
  scope: CommissionScopeType;
  instructorId?: string;
  rate: number;
  effectiveFrom?: Date;
  createdByUserId: string;
}): Promise<string> {
  const effectiveFrom = params.effectiveFrom ?? new Date();

  // End any existing active rule for this scope+instructor
  await db.commissionRule.updateMany({
    where: {
      scope: params.scope,
      instructorId: params.instructorId ?? null,
      effectiveTo: null,
    },
    data: {
      effectiveTo: effectiveFrom,
    },
  });

  const rule = await db.commissionRule.create({
    data: {
      scope: params.scope,
      instructorId: params.instructorId ?? null,
      rate: params.rate,
      effectiveFrom,
      createdByUserId: params.createdByUserId,
    },
  });

  return rule.id;
}
