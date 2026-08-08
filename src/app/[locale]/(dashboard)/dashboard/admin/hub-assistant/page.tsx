"use client";

import { useEffect, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
  Bot,
  ListPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listHubIntentRules,
  createHubIntentRule,
  updateHubIntentRule,
  deleteHubIntentRule,
  type AdminIntentRuleView,
} from "@/actions/admin-hub-intents";
import type { HubAssistantActionSpec } from "@/lib/services/hub-assistant";

type StepKind = HubAssistantActionSpec["kind"];

interface ActionStepForm {
  kind: StepKind;
  value: string;
  teaser: boolean;
}

interface RuleForm {
  ruleKey: string;
  messageKey: string;
  keywords: string;
  enabled: boolean;
  sortOrder: string;
  steps: ActionStepForm[];
}

const emptyRuleForm: RuleForm = {
  ruleKey: "",
  messageKey: "instructorHub.assistant.",
  keywords: "",
  enabled: true,
  sortOrder: "0",
  steps: [],
};

function specToSteps(spec: unknown[]): ActionStepForm[] {
  return spec.map((s) => {
    const step = s as Record<string, unknown>;
    switch (step.kind) {
      case "program":
        return { kind: "program", value: String(step.slug ?? ""), teaser: Boolean(step.teaser) };
      case "service":
        return { kind: "service", value: String(step.name ?? ""), teaser: false };
      case "resource":
        return { kind: "resource", value: String(step.title ?? ""), teaser: false };
      default:
        return { kind: step.kind as StepKind, value: "", teaser: false };
    }
  });
}

function stepsToSpec(steps: ActionStepForm[]): HubAssistantActionSpec[] {
  return steps
    .filter((s) => s.kind === "browseServices" || s.kind === "browseResources" || s.value.trim())
    .map((s) => {
      switch (s.kind) {
        case "program":
          return { kind: "program", slug: s.value.trim(), teaser: s.teaser || undefined };
        case "service":
          return { kind: "service", name: s.value.trim() };
        case "resource":
          return { kind: "resource", title: s.value.trim() };
        default:
          return { kind: s.kind };
      }
    });
}

export default function AdminHubAssistantRulesPage() {
  const t = useTranslations("hubAssistantAdmin");
  const [rules, setRules] = useState<AdminIntentRuleView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminIntentRuleView | null>(null);
  const [form, setForm] = useState<RuleForm>(emptyRuleForm);
  const [saving, setSaving] = useState(false);

  const reload = () => {
    listHubIntentRules().then(setRules).catch((e) => setError(String(e)));
  };

  useEffect(() => {
    reload();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyRuleForm);
    setShowForm(true);
  };

  const openEdit = (r: AdminIntentRuleView) => {
    setEditing(r);
    setForm({
      ruleKey: r.ruleKey,
      messageKey: r.messageKey,
      keywords: r.keywords.join(", "),
      enabled: r.enabled,
      sortOrder: String(r.sortOrder),
      steps: specToSteps(r.actionSpec),
    });
    setShowForm(true);
  };

  const saveRule = async () => {
    setSaving(true);
    setError(null);
    try {
      const keywords = form.keywords
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const actionSpec = stepsToSpec(form.steps);
      const base = {
        ruleKey: form.ruleKey,
        messageKey: form.messageKey,
        keywords,
        enabled: form.enabled,
        sortOrder: Number(form.sortOrder) || 0,
        actionSpec,
      };
      if (editing) {
        await updateHubIntentRule({ id: editing.id, ...base });
      } else {
        await createHubIntentRule(base);
      }
      setShowForm(false);
      reload();
      flash(t("saved"));
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  if (!rules) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const updateStep = (index: number, patch: Partial<ActionStepForm>) => {
    setForm((f) => ({
      ...f,
      steps: f.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    }));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <Bot className="w-6 h-6 text-primary" />
            {t("title")}
          </h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newRule")}
        </button>
      </div>

      <div className="p-3 mb-4 rounded-lg bg-accent/5 border border-accent/10 text-xs text-text-muted">
        {t("fallbackNote")}
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 mb-4 bg-accent/10 border border-accent/30 rounded-lg text-accent text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {rules.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-16">{t("emptyList")}</p>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => (
            <div key={rule.id} className="bg-surface border border-border rounded-xl p-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-mono text-sm font-semibold text-text">{rule.ruleKey}</h3>
                    <span
                      className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                        rule.enabled ? "text-accent bg-accent/10" : "text-text-muted bg-surface-muted"
                      }`}
                    >
                      {rule.enabled ? t("active") : t("inactive")}
                    </span>
                    <span className="text-xs text-text-muted">#{rule.sortOrder}</span>
                  </div>
                  <p className="text-xs text-text-muted mt-1 font-mono">{rule.messageKey}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {rule.keywords.slice(0, 8).map((k) => (
                      <span key={k} className="text-[11px] bg-surface-alt border border-border rounded-full px-2 py-0.5 text-text-muted">
                        {k}
                      </span>
                    ))}
                    {rule.keywords.length > 8 && (
                      <span className="text-[11px] text-text-muted px-1 py-0.5">+{rule.keywords.length - 8}</span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted mt-1.5">
                    {t("stepsCount", { count: rule.actionSpec.length })} · {t("keywordsCount", { count: rule.keywords.length })}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={async () => {
                      try {
                        await updateHubIntentRule({ id: rule.id, enabled: !rule.enabled });
                        reload();
                        flash(t("saved"));
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={rule.enabled ? t("inactive") : t("active")}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${rule.enabled ? "text-accent" : "text-text-muted"}`} />
                  </button>
                  <button
                    onClick={() => openEdit(rule)}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={t("editRule")}
                  >
                    <Pencil className="w-4 h-4 text-text-muted" />
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(t("deleteConfirm"))) return;
                      try {
                        await deleteHubIntentRule(rule.id);
                        reload();
                        flash(t("saved"));
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                    className="p-2 rounded-lg hover:bg-red-50 transition-colors"
                    title={t("deleteRule")}
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Rule form modal ─────────────────────────── */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-2xl my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">{editing ? t("editRule") : t("newRule")}</h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-surface-muted">
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("ruleKey")}</span>
                  <input
                    value={form.ruleKey}
                    onChange={(e) =>
                      setForm({ ...form, ruleKey: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })
                    }
                    placeholder="video-editing"
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary font-mono"
                  />
                  <span className="text-[11px] text-text-muted mt-1 block">{t("ruleKeyHint")}</span>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("sortOrder")}</span>
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("messageKey")}</span>
                <input
                  value={form.messageKey}
                  onChange={(e) => setForm({ ...form, messageKey: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary font-mono"
                />
                <span className="text-[11px] text-text-muted mt-1 block">{t("messageKeyHint")}</span>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("keywords")}</span>
                <textarea
                  value={form.keywords}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
                <span className="text-[11px] text-text-muted mt-1 block">{t("keywordsHint")}</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-text">{t("enabled")}</span>
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-text-muted">{t("actionSteps")}</span>
                  <button
                    onClick={() =>
                      setForm((f) => ({ ...f, steps: [...f.steps, { kind: "program", value: "", teaser: false }] }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    {t("addStep")}
                  </button>
                </div>
                <span className="text-[11px] text-text-muted mt-1 block mb-2">{t("actionStepsHint")}</span>

                {form.steps.length === 0 && (
                  <p className="text-xs text-text-muted text-center py-4 border border-dashed border-border rounded-lg">
                    {t("emptyList")}
                  </p>
                )}

                <div className="space-y-2">
                  {form.steps.map((step, index) => (
                    <div key={index} className="flex items-center gap-2 rounded-lg bg-surface-alt border border-border p-2">
                      <select
                        value={step.kind}
                        onChange={(e) =>
                          updateStep(index, { kind: e.target.value as StepKind, value: "" })
                        }
                        className="px-2 py-1.5 text-sm bg-surface border border-border rounded-lg outline-none focus:border-primary"
                      >
                        <option value="program">{t("kind_program")}</option>
                        <option value="service">{t("kind_service")}</option>
                        <option value="resource">{t("kind_resource")}</option>
                        <option value="browseServices">{t("kind_browseServices")}</option>
                        <option value="browseResources">{t("kind_browseResources")}</option>
                      </select>
                      {(step.kind === "program" || step.kind === "service" || step.kind === "resource") && (
                        <input
                          value={step.value}
                          onChange={(e) => updateStep(index, { value: e.target.value })}
                          placeholder={
                            step.kind === "program"
                              ? t("fieldProgramSlug")
                              : step.kind === "service"
                                ? t("fieldServiceName")
                                : t("fieldResourceTitle")
                          }
                          className="flex-1 px-3 py-1.5 text-sm bg-surface border border-border rounded-lg outline-none focus:border-primary"
                        />
                      )}
                      {step.kind === "program" && (
                        <label className="flex items-center gap-1 text-xs text-text-muted shrink-0">
                          <input
                            type="checkbox"
                            checked={step.teaser}
                            onChange={(e) => updateStep(index, { teaser: e.target.checked })}
                            className="rounded border-border"
                          />
                          {t("teaser")}
                        </label>
                      )}
                      <button
                        onClick={() => setForm((f) => ({ ...f, steps: f.steps.filter((_, i) => i !== index) }))}
                        className="p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                onClick={() => void saveRule()}
                disabled={saving || !form.ruleKey.trim() || !form.messageKey.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
