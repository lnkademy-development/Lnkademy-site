-- Seed SiteFooterConfig with the default footer groups/links
-- matching the hardcoded i18n fallback in footer.tsx.
-- Only fills empty groups, never overwrites existing custom configs.

-- EN: upsert empty → defaults
UPDATE "SiteFooterConfig"
SET "groups" = '[{"id":"cat-en","title":"Categories","links":[{"id":"web-dev","label":"Web Development","href":"/courses?category=web-development","external":false},{"id":"mob-dev","label":"Mobile Development","href":"/courses?category=mobile-development","external":false},{"id":"data-sci","label":"Data Science","href":"/courses?category=data-science","external":false},{"id":"cyber","label":"Cybersecurity","href":"/courses?category=ciberseguridad","external":false},{"id":"all-cat","label":"All Categories","href":"/courses","external":false}]},{"id":"comp-en","title":"Company","links":[{"id":"instr","label":"For Instructors","href":"/for-instructors","external":false},{"id":"apply","label":"Apply as Instructor","href":"/apply/instructor","external":false}]},{"id":"supp-en","title":"Support","links":[{"id":"faq","label":"FAQ","href":"/faq","external":false},{"id":"contact","label":"Contact Us","href":"/contact","external":false}]},{"id":"legal-en","title":"Legal","links":[{"id":"tos","label":"Terms of Service","href":"/terms","external":false},{"id":"pp","label":"Privacy Policy","href":"/privacy","external":false}]}]'::jsonb,
    "updatedAt" = NOW()
WHERE "locale" = 'en' AND ("groups" IS NULL OR "groups" = '[]'::jsonb);

-- AR: create if missing
INSERT INTO "SiteFooterConfig" ("id", "locale", "groups", "updatedAt", "updatedByUserId")
SELECT
  gen_random_uuid()::text, 'ar',
  '[{"id":"cat-ar","title":"التصنيفات","links":[{"id":"web-dev","label":"تطوير الويب","href":"/courses?category=web-development","external":false},{"id":"mob-dev","label":"تطوير التطبيقات","href":"/courses?category=mobile-development","external":false},{"id":"data-sci","label":"علوم البيانات","href":"/courses?category=data-science","external":false},{"id":"cyber","label":"الأمن السيبراني","href":"/courses?category=ciberseguridad","external":false},{"id":"all-cat","label":"جميع التصنيفات","href":"/courses","external":false}]},{"id":"comp-ar","title":"الشركة","links":[{"id":"instr","label":"للمدربين","href":"/for-instructors","external":false},{"id":"apply","label":"قدّم كمدرّب","href":"/apply/instructor","external":false}]},{"id":"supp-ar","title":"الدعم","links":[{"id":"faq","label":"الأسئلة الشائعة","href":"/faq","external":false},{"id":"contact","label":"اتصل بنا","href":"/contact","external":false}]},{"id":"legal-ar","title":"القانوني","links":[{"id":"tos","label":"شروط الخدمة","href":"/terms","external":false},{"id":"pp","label":"سياسة الخصوصية","href":"/privacy","external":false}]}]'::jsonb,
  NOW(),
  (SELECT "id" FROM "User" LIMIT 1)
ON CONFLICT ("locale") DO NOTHING;

-- AR: fill empty groups
UPDATE "SiteFooterConfig"
SET "groups" = '[{"id":"cat-ar","title":"التصنيفات","links":[{"id":"web-dev","label":"تطوير الويب","href":"/courses?category=web-development","external":false},{"id":"mob-dev","label":"تطوير التطبيقات","href":"/courses?category=mobile-development","external":false},{"id":"data-sci","label":"علوم البيانات","href":"/courses?category=data-science","external":false},{"id":"cyber","label":"الأمن السيبراني","href":"/courses?category=ciberseguridad","external":false},{"id":"all-cat","label":"جميع التصنيفات","href":"/courses","external":false}]},{"id":"comp-ar","title":"الشركة","links":[{"id":"instr","label":"للمدربين","href":"/for-instructors","external":false},{"id":"apply","label":"قدّم كمدرّب","href":"/apply/instructor","external":false}]},{"id":"supp-ar","title":"الدعم","links":[{"id":"faq","label":"الأسئلة الشائعة","href":"/faq","external":false},{"id":"contact","label":"اتصل بنا","href":"/contact","external":false}]},{"id":"legal-ar","title":"القانوني","links":[{"id":"tos","label":"شروط الخدمة","href":"/terms","external":false},{"id":"pp","label":"سياسة الخصوصية","href":"/privacy","external":false}]}]'::jsonb,
    "updatedAt" = NOW()
WHERE "locale" = 'ar' AND ("groups" IS NULL OR "groups" = '[]'::jsonb);
