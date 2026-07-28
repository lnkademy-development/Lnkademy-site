import { db } from "@/lib/db";

export interface PromoPricingInput {
  courseHours: number;
  studentCount: number;
  validityTierId: string;
}

export interface PromoPricingResult {
  baseFee: number;
  perHourFee: number;
  courseHours: number;
  studentCount: number;
  validityMultiplier: number;
  validityLabel: string;
  validityMonths: number;
  packagePrice: number;
  breakdown: {
    baseComponent: number;
    hourlyComponent: number;
    subtotalBeforeMultiplier: number;
    finalPrice: number;
  };
}

/**
 * Calculates the promo code package price using the configurable formula:
 * package_price = [ base_fee + (per_hour_fee × course_hours) ] × student_count × validity_multiplier
 *
 * All values read from database — never trust client-sent prices.
 */
export async function calculatePromoPackagePrice(
  input: PromoPricingInput
): Promise<PromoPricingResult> {
  // Fetch pricing settings (single-row table, upsert if missing)
  let pricingSetting = await db.promoCodePricingSetting.findFirst();
  if (!pricingSetting) {
    // Create default if missing
    pricingSetting = await db.promoCodePricingSetting.create({
      data: {
        baseFee: 2,
        perHourFee: 0.5,
        updatedByUserId: "system",
      },
    });
  }

  const baseFee = Number(pricingSetting.baseFee);
  const perHourFee = Number(pricingSetting.perHourFee);

  // Fetch validity tier
  const tier = await db.promoCodeValidityTier.findUnique({
    where: { id: input.validityTierId },
  });
  if (!tier) {
    throw new Error(`Validity tier not found: ${input.validityTierId}`);
  }
  if (!tier.isActive) {
    throw new Error(`Validity tier "${tier.label}" is inactive`);
  }

  const validityMultiplier = Number(tier.multiplier);

  // Apply formula: [ base_fee + (per_hour_fee × course_hours) ] × student_count × validity_multiplier
  const baseComponent = baseFee;
  const hourlyComponent = perHourFee * input.courseHours;
  const subtotalBeforeMultiplier = (baseComponent + hourlyComponent) * input.studentCount;
  const finalPrice = subtotalBeforeMultiplier * validityMultiplier;

  // Round to 2 decimal places
  const packagePrice = Math.round(finalPrice * 100) / 100;

  return {
    baseFee,
    perHourFee,
    courseHours: input.courseHours,
    studentCount: input.studentCount,
    validityMultiplier,
    validityLabel: tier.label,
    validityMonths: tier.months,
    packagePrice,
    breakdown: {
      baseComponent,
      hourlyComponent,
      subtotalBeforeMultiplier: Math.round(subtotalBeforeMultiplier * 100) / 100,
      finalPrice: packagePrice,
    },
  };
}

/**
 * Fetches all active validity tiers, ordered by sortOrder.
 */
export async function getActiveValidityTiers() {
  return db.promoCodeValidityTier.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
}

/**
 * Fetches the current pricing settings.
 */
export async function getPricingSettings() {
  let setting = await db.promoCodePricingSetting.findFirst();
  if (!setting) {
    setting = await db.promoCodePricingSetting.create({
      data: {
        baseFee: 2,
        perHourFee: 0.5,
        updatedByUserId: "system",
      },
    });
  }
  return setting;
}
