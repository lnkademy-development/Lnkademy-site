"use client";

import { useState, useEffect } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import {
  listCommissionRules,
  createCommissionRuleForSuperAdmin,
  updatePricingSettingsForSuperAdmin,
  getPricingSettingsForSuperAdmin,
  listValidityTiersForSuperAdmin,
  createValidityTierForSuperAdmin,
  updateValidityTierForSuperAdmin,
  deleteValidityTierForSuperAdmin,
} from "@/actions/super-admin";
import { Plus, Pencil, Trash2, Save, X, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

interface CommissionRule {
  id: string;
  scope: string;
  rate: unknown;
  effectiveFrom: string;
  effectiveTo: string | null;
  instructorId: string | null;
  instructor: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
}

interface PricingSettings {
  id: string;
  baseFee: unknown;
  perHourFee: unknown;
}

interface ValidityTier {
  id: string;
  label: string;
  months: unknown;
  multiplier: unknown;
  sortOrder: number;
  isActive: boolean;
}

export default function FinancialPolicyPage() {
  const tc = useTranslations("dashboard.superAdmin");
  const { can, ready } = usePermission();
  const [tab, setTab] = useState<"commission" | "pricing" | "tiers">("commission");
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [pricing, setPricing] = useState<PricingSettings | null>(null);
  const [tiers, setTiers] = useState<ValidityTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      listCommissionRules(),
      listValidityTiersForSuperAdmin(),
    ]).then(([r, t]) => {
      setRules(r as unknown as CommissionRule[]);
      setTiers(t as ValidityTier[]);
      setLoading(false);
    });
  }, []);

  const loadPricing = async () => {
    const s = await getPricingSettingsForSuperAdmin();
    setPricing(s as unknown as PricingSettings);
  };

  useEffect(() => {
    if (tab === "pricing") loadPricing();
  }, [tab]);

  if (!ready) return <div className="text-center py-8 text-text-muted">{tc("loading")}</div>;
  if (!can("admin.audit.view")) return <Forbidden />;
  if (loading) return <div className="text-center py-8 text-text-muted">{tc("loading")}</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text">{tc("financialPolicyTitle")}</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}

      <div className="flex gap-2 border-b border-border">
        {(["commission", "pricing", "tiers"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? "border-purple-600 text-purple-600"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t === "commission" ? tc("commissionRulesTab") : t === "pricing" ? tc("pricingSettingsTab") : tc("validityTiersTab")}
          </button>
        ))}
      </div>

      {tab === "commission" && (
        <CommissionTab rules={rules} setRules={setRules} setError={setError} />
      )}
      {tab === "pricing" && pricing && (
        <PricingTab pricing={pricing} setPricing={setPricing} setError={setError} />
      )}
      {tab === "tiers" && (
        <TiersTab tiers={tiers} setTiers={setTiers} setError={setError} />
      )}
    </div>
  );
}

function CommissionTab({
  rules,
  setRules,
  setError,
}: {
  rules: CommissionRule[];
  setRules: (r: CommissionRule[]) => void;
  setError: (e: string) => void;
}) {
  const tc = useTranslations("dashboard.superAdmin");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ scope: "GLOBAL", rate: "0.30", instructorId: "" });

  const handleCreate = async () => {
    try {
      setError("");
      await createCommissionRuleForSuperAdmin({
        scope: form.scope as "GLOBAL" | "INSTRUCTOR" | "REFERRAL",
        rate: parseFloat(form.rate),
        instructorId: form.instructorId || undefined,
      });
      const updated = await listCommissionRules();
      setRules(updated as unknown as CommissionRule[]);
      setShowForm(false);
      setForm({ scope: "GLOBAL", rate: "0.30", instructorId: "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setShowForm(!showForm)}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm"
      >
        <Plus className="w-4 h-4" /> {tc("newCommissionRule")}
      </button>

      {showForm && (
        <div className="bg-surface border border-border rounded-xl p-4 flex gap-3 items-end">
          <div>
            <label className="text-xs text-text-muted">{tc("scope")}</label>
            <select
              value={form.scope}
              onChange={(e) => setForm({ ...form, scope: e.target.value })}
              className="block w-32 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
            >
              <option value="GLOBAL">GLOBAL</option>
              <option value="REFERRAL">REFERRAL</option>
              <option value="INSTRUCTOR">INSTRUCTOR</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-text-muted">{tc("rate")}</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={form.rate}
              onChange={(e) => setForm({ ...form, rate: e.target.value })}
              className="block w-24 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
            />
          </div>
          {form.scope === "INSTRUCTOR" && (
            <div>
              <label className="text-xs text-text-muted">{tc("instructorId")}</label>
              <input
                type="text"
                value={form.instructorId}
                onChange={(e) => setForm({ ...form, instructorId: e.target.value })}
                className="block w-48 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
              />
            </div>
          )}
          <button onClick={handleCreate} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">
            <Save className="w-4 h-4 inline mr-1" /> {tc("create")}
          </button>
          <button onClick={() => setShowForm(false)} className="px-4 py-2 border border-border rounded-lg text-sm">
            <X className="w-4 h-4 inline mr-1" /> {tc("cancel")}
          </button>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt border-b border-border">
            <tr>
              <th className="text-left p-3 font-medium text-text-muted">{tc("scope")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("rate")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("instructor")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("effectiveFrom")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("effectiveTo")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("createdBy")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rules.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-3">
                  <EmptyState
                    compact
                    title={tc("emptyStates.noCommissionRules")}
                    description={tc("emptyStates.noCommissionRulesHint")}
                  />
                </td>
              </tr>
            ) : null}
            {rules.map((rule) => (
              <tr key={rule.id} className="hover:bg-surface-alt">
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    rule.scope === "GLOBAL" ? "bg-blue-100 text-blue-700" :
                    rule.scope === "REFERRAL" ? "bg-green-100 text-green-700" :
                    "bg-amber-100 text-amber-700"
                  }`}>{rule.scope}</span>
                </td>
                <td className="p-3 font-mono text-text">{(Number(rule.rate) * 100).toFixed(1)}%</td>
                <td className="p-3 text-text-muted text-xs">{rule.instructor?.name ?? "—"}</td>
                <td className="p-3 text-text-muted text-xs">{new Date(rule.effectiveFrom).toLocaleDateString()}</td>
                <td className="p-3 text-text-muted text-xs">{rule.effectiveTo ? new Date(rule.effectiveTo).toLocaleDateString() : "Active"}</td>
                <td className="p-3 text-text-muted text-xs">{rule.createdBy.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PricingTab({
  pricing,
  setPricing,
  setError,
}: {
  pricing: PricingSettings;
  setPricing: (p: PricingSettings) => void;
  setError: (e: string) => void;
}) {
  const tc = useTranslations("dashboard.superAdmin");
  const [baseFee, setBaseFee] = useState(String(Number(pricing.baseFee)));
  const [perHourFee, setPerHourFee] = useState(String(Number(pricing.perHourFee)));

  const handleSave = async () => {
    try {
      setError("");
      await updatePricingSettingsForSuperAdmin({
        baseFee: parseFloat(baseFee),
        perHourFee: parseFloat(perHourFee),
      });
      setPricing({ ...pricing, baseFee: parseFloat(baseFee), perHourFee: parseFloat(perHourFee) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-border rounded-xl p-6 max-w-md space-y-4">
        <h3 className="font-semibold text-text">{tc("promoCodePricing")}</h3>
        <div>
          <label className="text-xs text-text-muted">{tc("baseFee")}</label>
          <input
            type="number"
            step="0.01"
            value={baseFee}
            onChange={(e) => setBaseFee(e.target.value)}
            className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
          />
        </div>
        <div>
          <label className="text-xs text-text-muted">{tc("perHourFee")}</label>
          <input
            type="number"
            step="0.01"
            value={perHourFee}
            onChange={(e) => setPerHourFee(e.target.value)}
            className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
          />
        </div>
        <div className="bg-surface-alt rounded-lg p-3 text-xs text-text-muted">
          {tc("formula")}
        </div>
        <button onClick={handleSave} className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm">
          <Save className="w-4 h-4 inline mr-1" /> {tc("saveSettings")}
        </button>
      </div>
    </div>
  );
}

function TiersTab({
  tiers,
  setTiers,
  setError,
}: {
  tiers: ValidityTier[];
  setTiers: (t: ValidityTier[]) => void;
  setError: (e: string) => void;
}) {
  const tc = useTranslations("dashboard.superAdmin");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: "", months: "1", multiplier: "1.0", sortOrder: "0" });

  const handleCreate = async () => {
    try {
      setError("");
      await createValidityTierForSuperAdmin({
        label: form.label,
        months: parseFloat(form.months),
        multiplier: parseFloat(form.multiplier),
        sortOrder: parseInt(form.sortOrder),
      });
      const updated = await listValidityTiersForSuperAdmin();
      setTiers(updated as ValidityTier[]);
      setShowForm(false);
      setForm({ label: "", months: "1", multiplier: "1.0", sortOrder: "0" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleToggle = async (tier: ValidityTier) => {
    try {
      setError("");
      await updateValidityTierForSuperAdmin(tier.id, { isActive: !tier.isActive });
      setTiers(tiers.map((t) => t.id === tier.id ? { ...t, isActive: !t.isActive } : t));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleDelete = async (tierId: string) => {
    if (!confirm(tc("deleteConfirmTier"))) return;
    try {
      setError("");
      await deleteValidityTierForSuperAdmin(tierId);
      setTiers(tiers.filter((t) => t.id !== tierId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setShowForm(!showForm)}
        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm"
      >
        <Plus className="w-4 h-4" /> {tc("newValidityTier")}
      </button>

      {showForm && (
        <div className="bg-surface border border-border rounded-xl p-4 flex gap-3 items-end flex-wrap">
          <div>
            <label className="text-xs text-text-muted">{tc("label")}</label>
            <input type="text" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="block w-40 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1" />
          </div>
          <div>
            <label className="text-xs text-text-muted">{tc("months")}</label>
            <input type="number" step="0.5" value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })}
              className="block w-24 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1" />
          </div>
          <div>
            <label className="text-xs text-text-muted">{tc("multiplier")}</label>
            <input type="number" step="0.01" value={form.multiplier} onChange={(e) => setForm({ ...form, multiplier: e.target.value })}
              className="block w-24 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1" />
          </div>
          <div>
            <label className="text-xs text-text-muted">{tc("sort")}</label>
            <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              className="block w-20 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1" />
          </div>
          <button onClick={handleCreate} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">
            <Save className="w-4 h-4 inline mr-1" /> {tc("create")}
          </button>
          <button onClick={() => setShowForm(false)} className="px-4 py-2 border border-border rounded-lg text-sm">
            <X className="w-4 h-4 inline mr-1" /> {tc("cancel")}
          </button>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt border-b border-border">
            <tr>
              <th className="text-left p-3 font-medium text-text-muted">{tc("label")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("months")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("multiplier")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("sort")}</th>
              <th className="text-left p-3 font-medium text-text-muted">{tc("active")}</th>
              <th className="text-right p-3 font-medium text-text-muted">{tc("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tiers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-3">
                  <EmptyState
                    compact
                    title={tc("emptyStates.noValidityTiers")}
                    description={tc("emptyStates.noValidityTiersHint")}
                  />
                </td>
              </tr>
            ) : null}
            {tiers.map((tier) => (
              <tr key={tier.id} className="hover:bg-surface-alt">
                <td className="p-3 font-medium text-text">{tier.label}</td>
                <td className="p-3 text-text-muted">{Number(tier.months)}</td>
                <td className="p-3 font-mono text-text">{Number(tier.multiplier)}x</td>
                <td className="p-3 text-text-muted">{tier.sortOrder}</td>
                <td className="p-3">
                  <button
                    onClick={() => handleToggle(tier)}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      tier.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {tier.isActive ? tc("active") : tc("inactive")}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button onClick={() => handleDelete(tier.id)} className="text-red-600 hover:text-red-800 text-xs">
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
