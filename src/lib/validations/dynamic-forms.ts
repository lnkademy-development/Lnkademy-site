import { z } from "zod";

export const FORM_FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "number",
  "single_select",
  "multi_select",
  "file",
  "boolean",
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const FORM_UPLOAD_EXTENSIONS = [
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".txt",
  ".png", ".jpg", ".jpeg", ".gif", ".webp",
] as const;

export const FORM_MAX_FIELD_COUNT = 50;

const baseFieldSchema = {
  id: z.string().min(1),
  label: z.string().min(1).max(200),
  required: z.boolean().default(false),
  placeholder: z.string().max(300).optional().nullable(),
  helperText: z.string().max(300).optional().nullable(),
};

const shortTextFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("short_text"),
  minLength: z.number().int().min(0).max(10000).optional(),
  maxLength: z.number().int().min(1).max(10000).optional(),
});

const longTextFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("long_text"),
  minLength: z.number().int().min(0).max(20000).optional(),
  maxLength: z.number().int().min(1).max(20000).optional(),
});

const emailFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("email"),
});

const numberFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("number"),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
});

const singleSelectFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("single_select"),
  options: z.array(z.string().min(1).max(200)).min(2).max(50),
});

const multiSelectFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("multi_select"),
  options: z.array(z.string().min(1).max(200)).min(2).max(50),
});

const fileFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("file"),
  maxSizeMb: z.number().int().min(1).max(50).default(10),
  accept: z.array(z.enum(FORM_UPLOAD_EXTENSIONS)).min(1).max(20).default([...FORM_UPLOAD_EXTENSIONS]),
});

const booleanFieldSchema = z.object({
  ...baseFieldSchema,
  type: z.literal("boolean"),
});

export const dynamicFormFieldSchema = z.discriminatedUnion("type", [
  shortTextFieldSchema,
  longTextFieldSchema,
  emailFieldSchema,
  numberFieldSchema,
  singleSelectFieldSchema,
  multiSelectFieldSchema,
  fileFieldSchema,
  booleanFieldSchema,
]);

export const nonFileDynamicFormFieldSchema = z.discriminatedUnion("type", [
  shortTextFieldSchema,
  longTextFieldSchema,
  emailFieldSchema,
  numberFieldSchema,
  singleSelectFieldSchema,
  multiSelectFieldSchema,
  booleanFieldSchema,
]);

export type DynamicFormField = z.infer<typeof dynamicFormFieldSchema>;
export type NonFileDynamicFormField = z.infer<typeof nonFileDynamicFormFieldSchema>;
export type DynamicFormFieldType = DynamicFormField["type"];

export const FORM_PATH_REGEX =
  /^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

export const dynamicFormSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(""),
  path: z
    .string()
    .min(1)
    .max(200)
    .regex(FORM_PATH_REGEX, "Path must be a lowercase slug path like /apply/jobs/junior-swe"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  fields: z.array(dynamicFormFieldSchema).max(FORM_MAX_FIELD_COUNT),
});

export type DynamicFormInput = z.infer<typeof dynamicFormSchema>;

export interface FormFileAnswer {
  name: string;
  url: string;
  size: number;
}

/**
 * Builds a server-side validation schema from the admin-configured field
 * schema. The public submit action validates against THIS, not just the
 * client-side checks, so tampered payloads are rejected.
 */
export function buildFormAnswerSchema(fields: DynamicFormField[]) {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of fields) {
    let schema: z.ZodTypeAny;

    switch (field.type) {
      case "short_text":
      case "long_text": {
        schema = z.string().trim();
        if (field.minLength) schema = (schema as z.ZodString).min(field.minLength, "TOO_SHORT");
        if (field.maxLength) schema = (schema as z.ZodString).max(field.maxLength, "TOO_LONG");
        break;
      }
      case "email":
        schema = z.string().trim().max(254).email("INVALID_EMAIL");
        break;
      case "number": {
        schema = z.number({ error: "INVALID_NUMBER" }).finite();
        if (field.min !== undefined) schema = (schema as z.ZodNumber).min(field.min, "BELOW_MIN");
        if (field.max !== undefined) schema = (schema as z.ZodNumber).max(field.max, "ABOVE_MAX");
        break;
      }
      case "single_select":
        schema = z
          .string()
          .refine((v) => v === "" || field.options.includes(v), "INVALID_OPTION");
        break;
      case "multi_select":
        schema = z
          .array(z.string())
          .refine((arr) => arr.every((v) => field.options.includes(v)), "INVALID_OPTION");
        break;
      case "file":
        schema = z
          .object({
            name: z.string().min(1).max(255),
            url: z
              .string()
              .min(1)
              .max(2000)
              .refine(
                (v) => v.startsWith("/api/storage/signed?key="),
                "INVALID_FILE_URL"
              ),
            size: z.number().int().nonnegative().max((field.maxSizeMb ?? 10) * 1024 * 1024),
          })
          .strict();
        break;
      case "boolean":
        schema = field.required
          ? z.boolean().refine((v) => v === true, "REQUIRED")
          : z.boolean({ error: "INVALID_BOOLEAN" });
        break;
    }

    if (field.required) {
      if (schema instanceof z.ZodString) {
        shape[field.id] = (schema as z.ZodString).min(1, "REQUIRED");
      } else if (schema instanceof z.ZodArray) {
        shape[field.id] = (schema as z.ZodArray<never>).min(1, "REQUIRED");
      } else {
        shape[field.id] = schema;
      }
    } else {
      shape[field.id] = schema.optional();
    }
  }

  return z.object(shape);
}

export type FormAnswerInput = z.infer<ReturnType<typeof buildFormAnswerSchema>>;
