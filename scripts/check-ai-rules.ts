import { db } from "../src/lib/db";

async function main() {
  const rules = await db.aiPricingRule.findMany();
  console.log("Existing rules:", JSON.stringify(rules, null, 2));
  console.log("Count:", rules.length);

  if (rules.length === 0) {
    console.log("No pricing rules found. Seeding default rules...");
    await db.aiPricingRule.createMany({
      data: [
        { minHours: 0, maxHours: 20, price: 200, label: "AI Tutor — Short Course", sortOrder: 0 },
        { minHours: 21, maxHours: 60, price: 350, label: "AI Tutor — Standard Course", sortOrder: 1 },
        { minHours: 61, maxHours: null, price: 500, label: "AI Tutor — Extended Course", sortOrder: 2 },
      ],
    });
    console.log("Default pricing rules seeded.");
  }

  await db.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
