import { getSettingValue } from "@/lib/services/settings";
import {
  nonFileDynamicFormFieldSchema,
  type NonFileDynamicFormField,
} from "@/lib/validations/dynamic-forms";

export const INSTRUCTOR_INTAKE_SETTING_KEY = "instructorIntakeConfig";

export const INSTRUCTOR_INTAKE_ALLOWED_TYPES = [
  "short_text",
  "long_text",
  "email",
  "number",
  "single_select",
  "multi_select",
  "boolean",
] as const;
export type InstructorIntakeFieldType = (typeof INSTRUCTOR_INTAKE_ALLOWED_TYPES)[number];

export const DEFAULT_INSTRUCTOR_INTAKE_FIELDS: NonFileDynamicFormField[] = [
  {
    id: "priorTeachingYears",
    type: "number",
    label: "Years of prior teaching experience",
    required: true,
    min: 0,
    max: 60,
    placeholder: "e.g. 3",
  },
  {
    id: "priorTeachingDetail",
    type: "long_text",
    label: "Where and what have you taught?",
    required: false,
    maxLength: 1000,
    placeholder: "Optional — describe your teaching background",
  },
  {
    id: "hasPriorCourseCreation",
    type: "boolean",
    label: "Have you created your own course content before?",
    required: false,
  },
  {
    id: "priorCourseCreationDetail",
    type: "long_text",
    label: "Tell us about the course content you have created",
    required: false,
    maxLength: 1000,
    placeholder: "Optional — platforms, topics, audience",
  },
  {
    id: "teachingChannel",
    type: "single_select",
    label: "Primary teaching channel",
    required: true,
    options: ["PLATFORM", "ONLINE", "IN_PERSON", "CORPORATE", "NONE"],
  },
  {
    id: "portfolioUrl",
    type: "short_text",
    label: "Portfolio or sample-work URL",
    required: false,
    placeholder: "https://…",
  },
  {
    id: "hasPriorStudentTraining",
    type: "boolean",
    label: "Have you trained students individually or in groups before?",
    required: false,
  },
  {
    id: "priorStudentTrainingDetail",
    type: "long_text",
    label: "Describe your previous student-training experience",
    required: false,
    maxLength: 1000,
    placeholder: "Optional — group size, context, outcomes",
  },
];

export function getDefaultInstructorIntakeFields(): NonFileDynamicFormField[] {
  return DEFAULT_INSTRUCTOR_INTAKE_FIELDS.map((f) => ({ ...f }));
}

/**
 * Returns the admin-configured instructor intake questions. Falls back to the
 * canonical default set when the setting is missing or fails validation, so a
 * corrupted value never breaks the apply flow.
 */
export async function getInstructorIntakeFields(): Promise<NonFileDynamicFormField[]> {
  const raw = await getSettingValue<unknown>(INSTRUCTOR_INTAKE_SETTING_KEY);
  if (raw == null) return getDefaultInstructorIntakeFields();
  const parsed = nonFileDynamicFormFieldSchema.array().safeParse(raw);
  if (!parsed.success || parsed.data.length === 0) return getDefaultInstructorIntakeFields();
  return parsed.data;
}
