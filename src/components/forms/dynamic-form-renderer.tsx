"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { submitFormResponse } from "@/actions/dynamic-forms";
import type { DynamicFormField } from "@/lib/validations/dynamic-forms";

interface FileAnswer {
  name: string;
  url: string;
  size: number;
}

export function DynamicFormRenderer({
  path,
  fields,
}: {
  path: string;
  fields: DynamicFormField[];
}) {
  const t = useTranslations("forms");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [files, setFiles] = useState<Record<string, FileAnswer | null>>({});
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [topError, setTopError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done">("idle");
  const [pending, startTransition] = useTransition();

  function setValue(fieldId: string, value: unknown) {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
    setErrors((prev) => {
      if (!(fieldId in prev)) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  }

  function setFieldError(fieldId: string, message: string) {
    setErrors((prev) => ({ ...prev, [fieldId]: message }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    for (const field of fields) {
      const v = values[field.id];
      const empty =
        v == null ||
        (typeof v === "string" && !v.trim()) ||
        (Array.isArray(v) && v.length === 0);

      if (field.required && empty) {
        next[field.id] = t("required");
        continue;
      }
      if (field.required && field.type === "boolean" && v !== true) {
        next[field.id] = t("required");
        continue;
      }
      if (field.type === "email" && typeof v === "string" && v.trim() && !/.+@.+\..+/.test(v.trim())) {
        next[field.id] = t("invalidEmail");
      }
      if (field.type === "number" && typeof v === "string" && v.trim()) {
        if (Number.isNaN(parseFloat(v))) next[field.id] = t("invalidNumber");
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function translateError(message: string): string {
    if (message.startsWith("RATE_LIMITED")) return t("rateLimited");
    if (message.startsWith("NOT_FOUND")) return t("notFound");
    if (message.startsWith("VALIDATION_FAILED")) {
      const codes = message.replace(/^VALIDATION_FAILED:\s*/, "").split(",").map((c) => c.trim());
      const known: Record<string, string> = {
        REQUIRED: t("required"),
        TOO_SHORT: t("tooShort"),
        TOO_LONG: t("tooLong"),
        INVALID_EMAIL: t("invalidEmail"),
        INVALID_NUMBER: t("invalidNumber"),
        BELOW_MIN: t("belowMin"),
        ABOVE_MAX: t("aboveMax"),
        INVALID_OPTION: t("invalidOption"),
        INVALID_FILE_URL: t("invalidFile"),
      };
      return codes.map((c) => known[c] ?? t("validationError")).join(", ");
    }
    return t("validationError");
  }

  function translateUploadError(code: string): string {
    if (code === "FILE_TOO_LARGE") return t("fileTooLarge");
    if (code === "UNSUPPORTED_FILE_TYPE") return t("unsupportedFileType");
    if (code === "RATE_LIMITED") return t("rateLimited");
    return t("uploadFailed");
  }

  async function handleFile(field: DynamicFormField, file: File | null) {
    if (!file) return;
    setUploading((prev) => ({ ...prev, [field.id]: true }));
    try {
      const fd = new FormData();
      fd.append("formPath", path);
      fd.append("file", file);
      const res = await fetch("/api/forms/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { error?: string; url?: string; name?: string; size?: number };
      if (!res.ok || !data.url) {
        setFieldError(field.id, translateUploadError(data.error ?? ""));
        return;
      }
      const answer: FileAnswer = { name: data.name ?? file.name, url: data.url, size: data.size ?? file.size };
      setFiles((prev) => ({ ...prev, [field.id]: answer }));
      setValues((prev) => ({ ...prev, [field.id]: answer }));
    } catch {
      setFieldError(field.id, t("uploadFailed"));
    } finally {
      setUploading((prev) => ({ ...prev, [field.id]: false }));
    }
  }

  function removeFile(fieldId: string) {
    setFiles((prev) => ({ ...prev, [fieldId]: null }));
    setValues((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTopError("");
    if (!validate()) return;

    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const v = values[field.id];
      if (v == null) continue;
      if (typeof v === "string" && !v.trim()) continue;
      if (Array.isArray(v) && v.length === 0) continue;
      if (field.type === "number" && typeof v === "string") {
        const num = parseFloat(v);
        if (Number.isNaN(num)) {
          setFieldError(field.id, t("invalidNumber"));
          return;
        }
        payload[field.id] = num;
      } else {
        payload[field.id] = v;
      }
    }

    startTransition(async () => {
      try {
        await submitFormResponse(path, payload);
        setStatus("done");
      } catch (err) {
        setStatus("idle");
        setTopError(translateError(err instanceof Error ? err.message : ""));
      }
    });
  }

  if (status === "done") {
    return (
      <div className="bg-surface border border-border rounded-2xl p-8 text-center">
        <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-3" />
        <h2 className="text-xl font-semibold text-text mb-1">{t("successTitle")}</h2>
        <p className="text-text-muted text-sm">{t("successMessage")}</p>
      </div>
    );
  }

  const inputClass =
    "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50";

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {fields.map((field) => (
        <div key={field.id} className="bg-surface border border-border rounded-2xl p-5">
          <label htmlFor={`form-field-${field.id}`} className="block font-medium text-text mb-1">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          {field.helperText && field.type !== "boolean" && (
            <p className="text-xs text-text-muted mb-3">{field.helperText}</p>
          )}

          {field.type === "short_text" && (
            <input
              id={`form-field-${field.id}`}
              type="text"
              value={(values[field.id] as string) ?? ""}
              onChange={(e) => setValue(field.id, e.target.value)}
              placeholder={field.placeholder ?? ""}
              minLength={field.minLength}
              maxLength={field.maxLength}
              disabled={pending}
              className={inputClass}
            />
          )}

          {field.type === "long_text" && (
            <textarea
              id={`form-field-${field.id}`}
              rows={4}
              value={(values[field.id] as string) ?? ""}
              onChange={(e) => setValue(field.id, e.target.value)}
              placeholder={field.placeholder ?? ""}
              minLength={field.minLength}
              maxLength={field.maxLength}
              disabled={pending}
              className={inputClass}
            />
          )}

          {field.type === "email" && (
            <input
              id={`form-field-${field.id}`}
              type="email"
              value={(values[field.id] as string) ?? ""}
              onChange={(e) => setValue(field.id, e.target.value)}
              placeholder={field.placeholder ?? ""}
              disabled={pending}
              className={inputClass}
            />
          )}

          {field.type === "number" && (
            <input
              id={`form-field-${field.id}`}
              type="number"
              value={(values[field.id] as string) ?? ""}
              onChange={(e) => setValue(field.id, e.target.value)}
              placeholder={field.placeholder ?? ""}
              min={field.min}
              max={field.max}
              step={field.step}
              disabled={pending}
              className={inputClass}
            />
          )}

          {field.type === "single_select" && (
            <select
              id={`form-field-${field.id}`}
              value={(values[field.id] as string) ?? ""}
              onChange={(e) => setValue(field.id, e.target.value)}
              disabled={pending}
              className={inputClass}
            >
              <option value="">{t("selectPlaceholder")}</option>
              {field.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}

          {field.type === "multi_select" && (
            <div className="space-y-2">
              {field.options.map((opt) => {
                const selected = ((values[field.id] as string[]) ?? []).includes(opt);
                return (
                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={pending}
                      onChange={(e) => {
                        const current = (values[field.id] as string[]) ?? [];
                        const next = e.target.checked
                          ? [...current, opt]
                          : current.filter((v) => v !== opt);
                        setValue(field.id, next);
                      }}
                      className="accent-primary"
                    />
                    <span className="text-sm text-text">{opt}</span>
                  </label>
                );
              })}
            </div>
          )}

          {field.type === "file" && (
            <div>
              {files[field.id] ? (
                <div className="flex items-center gap-2 bg-surface-alt border border-border rounded-lg px-3 py-2">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-sm text-text truncate flex-1">{files[field.id]?.name}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(field.id)}
                    disabled={pending}
                    aria-label={t("removeFile")}
                    className="text-text-muted hover:text-red-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label
                  className={`flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg px-4 py-6 cursor-pointer text-sm text-text-muted hover:border-primary/50 transition-colors ${
                    uploading[field.id] ? "opacity-50 pointer-events-none" : ""
                  }`}
                >
                  {uploading[field.id] ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UploadCloud className="w-4 h-4" />
                  )}
                  {uploading[field.id] ? t("uploading") : t("chooseFile")}
                  <input
                    id={`form-field-${field.id}`}
                    type="file"
                    className="sr-only"
                    disabled={pending}
                    onChange={(e) => handleFile(field, e.target.files?.[0] ?? null)}
                  />
                </label>
              )}
              <p className="text-xs text-text-muted mt-1">
                {t("acceptedExtensions", { extensions: field.accept.join(", ") })}
              </p>
            </div>
          )}

          {field.type === "boolean" && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                id={`form-field-${field.id}`}
                type="checkbox"
                checked={(values[field.id] as boolean) ?? false}
                disabled={pending}
                onChange={(e) => setValue(field.id, e.target.checked)}
                className="accent-primary"
              />
              <span className="text-sm text-text">{field.helperText ?? t("yesNo")}</span>
            </label>
          )}

          {errors[field.id] && (
            <p className="flex items-center gap-1.5 text-sm text-red-600 mt-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errors[field.id]}
            </p>
          )}
        </div>
      ))}

      {topError && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {topError}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}
        {t("submit")}
      </button>
    </form>
  );
}
