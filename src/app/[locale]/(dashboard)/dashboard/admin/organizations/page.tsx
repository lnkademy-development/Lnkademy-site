"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import {
  getOrganizations,
  getOrganization,
  createOrganization,
  updateOrganization,
  deleteOrganization,
  assignInstructorToOrganization,
  searchInstructors,
  type OrganizationInput,
} from "@/actions/organizations";
import { Loader2, Plus, Pencil, Trash2, X, Building2, Users, ExternalLink, Save } from "lucide-react";
import { cn } from "@/lib/utils";

interface Org {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  _count?: { instructors: number };
}

interface OrgDetail extends Org {
  instructors: {
    id: string;
    userId: string;
    user: { id: string; name: string; email: string; avatarUrl: string | null };
    verified: boolean;
    publishedCourses: number;
    totalStudents: number;
  }[];
}

export default function AdminOrganizationsPage() {
  const t = useTranslations("organizationAdmin");
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingOrg, setEditingOrg] = useState<OrgDetail | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Org | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [form, setForm] = useState<OrganizationInput>({
    name: "",
    slug: "",
    description: "",
    logoUrl: "",
    websiteUrl: "",
    isActive: true,
    sortOrder: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ id: string; name: string; email: string; instructorProfile: { organization: { id: string; name: string } | null } | null }[]>([]);
  const [searching, setSearching] = useState(false);

  const loadOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getOrganizations();
      setOrgs(data as unknown as Org[]);
    } catch (err) {
      console.error("Failed to load organizations:", err);
      setError(err instanceof Error ? err.message : t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { loadOrgs(); }, [loadOrgs]);

  const openCreate = () => {
    setEditingOrg(null);
    setForm({ name: "", slug: "", description: "", logoUrl: "", websiteUrl: "", isActive: true, sortOrder: orgs.length });
    setShowForm(true);
    setError(null);
  };

  const openEdit = async (org: Org) => {
    setError(null);
    try {
      const detail = await getOrganization(org.id);
      if (!detail) return;
      setEditingOrg(detail as unknown as OrgDetail);
      setForm({
        name: detail.name,
        slug: detail.slug,
        description: detail.description ?? "",
        logoUrl: detail.logoUrl ?? "",
        websiteUrl: detail.websiteUrl ?? "",
        isActive: detail.isActive,
        sortOrder: detail.sortOrder,
      });
      setShowForm(true);
    } catch {
      setError(t("loadError"));
    }
  };

  const generateSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleNameChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      name: value,
      slug: editingOrg ? prev.slug : generateSlug(value),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingOrg) {
        await updateOrganization(editingOrg.id, form);
      } else {
        await createOrganization(form);
      }
      setShowForm(false);
      loadOrgs();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (org: Org) => {
    try {
      await deleteOrganization(org.id);
      setConfirmDelete(null);
      if (editingOrg?.id === org.id) setShowForm(false);
      loadOrgs();
    } catch {
      setError(t("deleteError"));
    }
  };

  const handleAssignInstructor = async (userId: string, orgId: string | null) => {
    try {
      await assignInstructorToOrganization(userId, orgId);
      if (editingOrg) {
        const refreshed = await getOrganization(editingOrg.id);
        setEditingOrg(refreshed as unknown as OrgDetail);
      }
      loadOrgs();
    } catch {
      setError(t("assignError"));
    }
  };

  const handleSearchInstructors = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const results = await searchInstructors(query);
      setSearchResults(results as typeof searchResults);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleAssign = async (userId: string) => {
    if (!editingOrg) return;
    await handleAssignInstructor(userId, editingOrg.id);
    setSearchQuery("");
    setSearchResults([]);
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Building2 className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
            <p className="text-sm text-text-muted">{t("subtitle")}</p>
          </div>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors">
          <Plus className="w-4 h-4" />{t("addOrg")}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
        {/* Table */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted">
                <th className="text-left px-4 py-3 font-semibold text-text">{t("name")}</th>
                <th className="text-left px-4 py-3 font-semibold text-text hidden sm:table-cell">{t("slug")}</th>
                <th className="text-center px-4 py-3 font-semibold text-text">{t("instructors")}</th>
                <th className="text-center px-4 py-3 font-semibold text-text">{t("status")}</th>
                <th className="text-center px-4 py-3 font-semibold text-text">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-12 text-text-muted"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
              ) : orgs.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-text-muted">{t("empty")}</td></tr>
              ) : orgs.map((org) => (
                <tr key={org.id} className={cn("border-b border-border last:border-0 hover:bg-surface-muted/50 transition-colors cursor-pointer", editingOrg?.id === org.id && "bg-primary/5")} onClick={() => openEdit(org)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {org.logoUrl ? <img src={org.logoUrl} alt="" className="w-8 h-8 rounded object-cover" /> : <Building2 className="w-8 h-8 text-text-muted" />}
                      <div>
                        <div className="font-medium text-text">{org.name}</div>
                        <div className="text-xs text-text-muted sm:hidden">{org.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-muted hidden sm:table-cell">{org.slug}</td>
                  <td className="px-4 py-3 text-center text-text-muted">{org._count?.instructors ?? 0}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn("px-2 py-1 text-xs rounded-full", org.isActive ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200")}>
                      {org.isActive ? t("active") : t("inactive")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={(e) => { e.stopPropagation(); openEdit(org); }} className="p-1.5 rounded text-text-muted hover:text-primary hover:bg-primary/10"><Pencil className="w-4 h-4" /></button>
                      <button onClick={(e) => { e.stopPropagation(); setConfirmDelete(org); }} className="p-1.5 rounded text-text-muted hover:text-error hover:bg-error/10"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Detail / Form Panel */}
        {showForm && (
          <div className="bg-surface rounded-xl border border-border p-6 h-fit lg:sticky lg:top-24">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-text">{editingOrg ? t("editOrg") : t("createOrg")}</h2>
              <button onClick={() => setShowForm(false)} className="text-text-muted hover:text-text"><X className="w-5 h-5" /></button>
            </div>
            <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("name")} *</label>
                <input value={form.name} onChange={(e) => handleNameChange(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent" />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("slug")} *</label>
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required pattern="^[a-z0-9-]+$" className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent font-mono text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("description")}</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent" />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("logoUrl")}</label>
                <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent text-sm" />
                {form.logoUrl && <img src={form.logoUrl} alt="" className="mt-2 w-16 h-16 rounded object-cover border border-border" />}
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("websiteUrl")}</label>
                <input value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text mb-1">{t("sortOrder")}</label>
                  <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent" />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4 rounded border-border text-primary focus:ring-primary" />
                    {t("active")}
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 transition-colors">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {editingOrg ? t("update") : t("create")}
                </button>
                <button type="button" onClick={() => { setShowForm(false); setEditingOrg(null); }} className="px-4 py-2 border border-border rounded-lg text-text-muted hover:bg-surface-muted transition-colors">{t("cancel")}</button>
              </div>
            </form>

            {/* Assigned Instructors */}
            {editingOrg && (
              <div className="mt-6 pt-6 border-t border-border">
                <h3 className="font-semibold text-text mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4" />{t("assignedInstructors")} ({editingOrg.instructors.length})
                </h3>
                <div className="relative mb-3">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchInstructors(e.target.value)}
                    placeholder={t("searchInstructors")}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                  />
                  {searching && <Loader2 className="absolute right-3 top-2.5 w-4 h-4 animate-spin text-text-muted" />}
                  {searchResults.length > 0 && (
                    <div className="absolute z-10 top-full mt-1 w-full bg-surface border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {searchResults.map((r) => (
                        <button key={r.id} onClick={() => handleAssign(r.id)} className="w-full text-left px-3 py-2 hover:bg-surface-muted flex items-center justify-between text-sm">
                          <div>
                            <span className="text-text font-medium">{r.name}</span>
                            <span className="text-text-muted ml-2">{r.email}</span>
                          </div>
                          {r.instructorProfile?.organization && (
                            <span className="text-xs text-text-muted">{r.instructorProfile.organization.name}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {editingOrg.instructors.length === 0 ? (
                  <p className="text-sm text-text-muted">{t("noInstructors")}</p>
                ) : (
                  <ul className="space-y-2">
                    {editingOrg.instructors.map((inst) => (
                      <li key={inst.id} className="flex items-center justify-between p-2 rounded-lg bg-surface-muted">
                        <div className="flex items-center gap-2">
                          {inst.user.avatarUrl ? <img src={inst.user.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" /> : <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">{inst.user.name?.charAt(0) ?? "?"}</div>}
                          <div>
                            <div className="text-sm font-medium text-text">{inst.user.name}</div>
                            <div className="text-xs text-text-muted">{inst.publishedCourses} courses · {inst.totalStudents} students</div>
                          </div>
                        </div>
                        <button onClick={() => handleAssignInstructor(inst.userId, null)} className="text-xs text-text-muted hover:text-error transition-colors" title={t("unassign")}>{t("unassign")}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setConfirmDelete(null)}>
          <div className="bg-surface rounded-xl border border-border shadow-lg p-6 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-text mb-2">{t("deleteConfirmTitle")}</h3>
            <p className="text-sm text-text-muted mb-4">{t("deleteConfirmDesc", { name: confirmDelete.name })}</p>
            <div className="flex gap-2">
              <button onClick={() => handleDelete(confirmDelete)} className="flex-1 px-4 py-2 bg-error text-white rounded-lg hover:bg-red-700 transition-colors">{t("delete")}</button>
              <button onClick={() => setConfirmDelete(null)} className="flex-1 px-4 py-2 border border-border rounded-lg text-text-muted hover:bg-surface-muted transition-colors">{t("cancel")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
