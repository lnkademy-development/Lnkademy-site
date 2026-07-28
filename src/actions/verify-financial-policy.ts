"use server";

import { calculatePromoPackagePrice, getActiveValidityTiers, getPricingSettings } from "@/lib/services/promo-pricing";
import { resolveCommissionRate, resolveTransactionCommission } from "@/lib/services/commission";

interface TestResult {
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export async function runFinancialPolicyTests(): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // Test 1: 4-hour course, 100 students, 1 month → 400 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const oneMonth = tiers.find(t => t.months === 1);
    if (!oneMonth) throw new Error("1-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: oneMonth.id,
    });

    const pass = result.packagePrice === 400;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 1 month = 400 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 400, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 1 month", status: "FAIL", detail: String(e) });
  }

  // Test 2: 4-hour course, 100 students, 3 months → 500 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const threeMonth = tiers.find(t => t.months === 3);
    if (!threeMonth) throw new Error("3-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: threeMonth.id,
    });

    const pass = result.packagePrice === 500;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 3 months = 500 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 500, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 3 months", status: "FAIL", detail: String(e) });
  }

  // Test 3: 4-hour course, 100 students, 12 months → 800 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const twelveMonth = tiers.find(t => t.months === 12);
    if (!twelveMonth) throw new Error("12-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: twelveMonth.id,
    });

    const pass = result.packagePrice === 800;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 12 months = 800 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 800, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 12 months", status: "FAIL", detail: String(e) });
  }

  // Test 4: Custom tier — 2 weeks (0.5 months, multiplier 0.75) → 300 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const customTier = tiers.find(t => t.months === 0.5);
    if (!customTier) throw new Error("Custom 2-week tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: customTier.id,
    });

    const pass = result.packagePrice === 300;
    results.push({
      name: "Promo pricing: 4hr × 100 students × custom 2-week (×0.75) = 300 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 300, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: custom tier test", status: "FAIL", detail: String(e) });
  }

  // Test 5: Pricing settings read from DB (not hardcoded)
  try {
    const settings = await getPricingSettings();
    const pass = Number(settings.baseFee) === 2 && Number(settings.perHourFee) === 0.5;
    results.push({
      name: "Pricing settings read from DB (baseFee=2, perHourFee=0.5)",
      status: pass ? "PASS" : "FAIL",
      detail: `baseFee=${settings.baseFee}, perHourFee=${settings.perHourFee}`,
    });
  } catch (e) {
    results.push({ name: "Pricing settings from DB", status: "FAIL", detail: String(e) });
  }

  // Test 6: Validity tiers are dynamic (5 tiers seeded, not hardcoded 4)
  try {
    const tiers = await getActiveValidityTiers();
    const pass = tiers.length >= 5;
    results.push({
      name: `Validity tiers dynamic (${tiers.length} tiers including custom)`,
      status: pass ? "PASS" : "FAIL",
      detail: `tiers: ${tiers.map(t => t.label).join(", ")}`,
    });
  } catch (e) {
    results.push({ name: "Validity tiers dynamic", status: "FAIL", detail: String(e) });
  }

  // Test 7: Commission GLOBAL default (30%)
  try {
    const rate = await resolveCommissionRate("GLOBAL");
    const pass = rate.rate === 0.3;
    results.push({
      name: "Commission: GLOBAL rate = 30%",
      status: pass ? "PASS" : "FAIL",
      detail: `rate=${rate.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission GLOBAL rate", status: "FAIL", detail: String(e) });
  }

  // Test 8: Commission REFERRAL rate (15%)
  try {
    const rate = await resolveCommissionRate("REFERRAL");
    const pass = rate.rate === 0.15;
    results.push({
      name: "Commission: REFERRAL rate = 15%",
      status: pass ? "PASS" : "FAIL",
      detail: `rate=${rate.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission REFERRAL rate", status: "FAIL", detail: String(e) });
  }

  // Test 9: Transaction commission precedence — no instructor override → falls to GLOBAL
  try {
    const result = await resolveTransactionCommission("nonexistent-instructor-id", false);
    const pass = result.scope === "GLOBAL" && result.rate === 0.3;
    results.push({
      name: "Commission precedence: no instructor override → GLOBAL",
      status: pass ? "PASS" : "FAIL",
      detail: `scope=${result.scope}, rate=${result.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission precedence test", status: "FAIL", detail: String(e) });
  }

  // Test 10: Historical correctness — query before rule creation should throw
  try {
    const pastDate = new Date("2026-01-01");
    await resolveCommissionRate("GLOBAL", undefined, pastDate);
    results.push({
      name: "Commission historical: past-date query should throw",
      status: "FAIL",
      detail: "Expected error but got a result",
    });
  } catch {
    results.push({
      name: "Commission historical: past-date query throws error",
      status: "PASS",
      detail: "Correctly threw for date before any rule was effective",
    });
  }

  return results;
}
