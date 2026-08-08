"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  Upload,
  CheckCircle2,
  X,
  FolderPlus,
  FileText,
  ClipboardList,
  Wrench,
  Link2,
  Video,
  FolderArchive,
  Music2,
  FolderTree,
  BookOpen,
  Download,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listResourceLibraryItems,
  listResourceCategories,
  createResourceCategory,
  updateResourceCategory,
  deleteResourceCategory,
  createResourceItem,
  updateResourceItem,
  setResourceItemActive,
  deleteResourceItem,
  uploadResourceFile,
  type AdminResourceItemView,
  type ResourceCategoryView,
} from "@/actions/resource-library";
import { RESOURCE_LIBRARY_ITEM_TYPES } from "@/lib/validations/resource-library";
import type { ResourceLibraryItemType } from "@prisma/client";

type Tab = "items" | "categories";

const TYPE_ICONS: Record<string, typeof FileText> = {
  TEMPLATE: ClipboardList,
  DOCUMENT: FileText,
  TOOL: Wrench,
  LINK: Link2,
  VIDEO: Video,
  ARCHIVE: FolderArchive,
  AUDIO: Music2,
};

const ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip,.rar,.7z,.mp3,.wav,.ogg,.m4a,.ai,.fig,.psd,.svg,.png,.jpg,.jpeg,.webp,.gif";

interface ItemForm {
  title: string;
  description: string;
  categoryId: string;
  itemType: ResourceLibraryItemType;
  tags: string;
  isActive: boolean;
  externalUrl: string;
}

const emptyItemForm: ItemForm = {
  title: "",
  description: "",
  categoryId: "",
  itemType: "DOCUMENT",
  tags: "",
  isActive: true,
  externalUrl: "",
};

interface CategoryForm {
  name: string;
  slug: string;
  sortOrder: string;
}

const emptyCategoryForm: CategoryForm = { name: "", slug: "", sortOrder: "0" };

export default function AdminResourceLibraryPage() {
  const t = useTranslations("resourceLibraryAdmin");
  const [tab, setTab] = useState<Tab>("items");
  const [items, setItems] = useState<AdminResourceItemView[] | null>(null);
  const [categories, setCategories] = useState<ResourceCategoryView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminResourceItemView | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm>(emptyItemForm);
  const [savingItem, setSavingItem] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<Record<string, string>>({});

  const [showCatForm, setShowCatForm] = useState(false);
  const [editingCat, setEditingCat] = useState<ResourceCategoryView | null>(null);
  const [catForm, setCatForm] = useState<CategoryForm>(emptyCategoryForm);
  const [savingCat, setSavingCat] = useState(false);

  const reloadItems = () => {
    listResourceLibraryItems().then(setItems).catch((e) => setError(String(e)));
  };
  const reloadCategories = () => {
    listResourceCategories().then(setCategories).catch((e) => setError(String(e)));
  };
  const reloadAll = () => {
    reloadItems();
    reloadCategories();
  };

  useEffect(() => {
    reloadAll();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  // ─── Item form ─────────────────────────────────────────

  const openNewItem = () => {
    setEditingItem(null);
    setItemForm(emptyItemForm);
    setShowItemForm(true);
  };

  const openEditItem = (item: AdminResourceItemView) => {
    setEditingItem(item);
    setItemForm({
      title: item.title,
      description: item.description ?? "",
      categoryId: item.categoryId ?? "",
      itemType: item.itemType,
      tags: item.tags.join(", "),
      isActive: item.isActive,
      externalUrl: item.externalUrl ?? "",
    });
    setShowItemForm(true);
  };

  const saveItem = async () => {
    setSavingItem(true);
    setError(null);
    try {
      const tags = itemForm.tags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        title: itemForm.title,
        description: itemForm.description || undefined,
        categoryId: itemForm.categoryId || undefined,
        itemType: itemForm.itemType,
        tags,
        isActive: itemForm.isActive,
        externalUrl: itemForm.itemType === "LINK" ? itemForm.externalUrl || undefined : "",
      };
      if (editingItem) {
        const res = await updateResourceItem(editingItem.id, payload);
        if (!res.ok) {
          setError(res.error);
          return;
        }
      } else {
        const res = await createResourceItem(payload);
        if (!res.ok) {
          setError(res.error);
          return;
        }
      }
      setShowItemForm(false);
      reloadItems();
      flash(t("saved"));
    } catch (e) {
      setError(String(e));
    } finally {
      setSavingItem(false);
    }
  };

  const handleUpload = async (id: string, file: File) => {
    setUploadStatus((s) => ({ ...s, [id]: "uploading" }));
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        resolve(result.split(",")[1] ?? "");
      };
      reader.onerror = () => reject(new Error("READ_ERROR"));
      reader.readAsDataURL(file);
    });
    const res = await uploadResourceFile(id, {
      data: dataUrl,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
    });
    setUploadStatus((s) => ({ ...s, [id]: res.ok ? "done" : "failed" }));
    if (res.ok) {
      reloadItems();
      flash(t("fileUploaded"));
    } else {
      setError(res.error);
    }
    setTimeout(() => {
      setUploadStatus((s) => ({ ...s, [id]: "" }));
    }, 2500);
  };

  // ─── Category form ─────────────────────────────────────

  const openNewCat = () => {
    setEditingCat(null);
    setCatForm(emptyCategoryForm);
    setShowCatForm(true);
  };

  const openEditCat = (c: ResourceCategoryView) => {
    setEditingCat(c);
    setCatForm({ name: c.name, slug: c.slug, sortOrder: String(c.sortOrder) });
    setShowCatForm(true);
  };

  const saveCategory = async () => {
    setSavingCat(true);
    setError(null);
    try {
      const payload = {
        name: catForm.name,
        slug: catForm.slug,
        sortOrder: Number(catForm.sortOrder) || 0,
      };
      const res = editingCat
        ? await updateResourceCategory(editingCat.id, payload)
        : await createResourceCategory(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setShowCatForm(false);
      reloadAll();
      flash(t("saved"));
    } catch (e) {
      setError(String(e));
    } finally {
      setSavingCat(false);
    }
  };

  if (!items) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === "items" ? (
            <button
              onClick={openNewItem}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t("newItem")}
            </button>
          ) : (
            <button
              onClick={openNewCat}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
            >
              <FolderPlus className="w-4 h-4" />
              {t("newCategory")}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1 mb-6 bg-surface-muted rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab("items")}
          className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
            tab === "items" ? "bg-surface text-text shadow-sm" : "text-text-muted hover:text-text"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          {t("tabItems")}
        </button>
        <button
          onClick={() => setTab("categories")}
          className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
            tab === "categories" ? "bg-surface text-text shadow-sm" : "text-text-muted hover:text-text"
          }`}
        >
          <FolderTree className="w-4 h-4" />
          {t("tabCategories")}
        </button>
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

      {tab === "items" && (
        <>
          {items.length === 0 && (
            <p className="text-sm text-text-muted text-center py-16">{t("emptyItems")}</p>
          )}
          <div className="space-y-3">
            {items.map((item) => {
              const Icon = TYPE_ICONS[item.itemType] ?? FileText;
              const status = uploadStatus[item.id];
              return (
                <div key={item.id} className="bg-surface border border-border rounded-xl p-4">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-accent" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-text">{item.title}</h3>
                        <span className="text-xs font-medium text-primary bg-primary/10 rounded-full px-2 py-0.5">
                          {t(`type_${item.itemType}` as never)}
                        </span>
                        <span
                          className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                            item.isActive
                              ? "text-accent bg-accent/10"
                              : "text-text-muted bg-surface-muted"
                          }`}
                        >
                          {item.isActive ? t("active") : t("inactive")}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-sm text-text-muted mt-1 line-clamp-2">{item.description}</p>
                      )}
                      <p className="text-xs text-text-muted mt-1.5 flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5" />
                        {item.downloadCount} {t("downloads")}
                        {item.categoryName && (
                          <span>
                            · {item.categoryName}
                          </span>
                        )}
                        {item.hasFile && <span>· {t("hasFile")}</span>}
                        {item.externalUrl && <span>· {t("hasLink")}</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          uploadTargetRef.current = item.id;
                          fileRef.current?.click();
                        }}
                        className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                        title={t("uploadFile")}
                      >
                        <Upload className="w-4 h-4 text-text-muted" />
                      </button>
                      <input
                        ref={fileRef}
                        type="file"
                        accept={ACCEPT}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          const targetId = uploadTargetRef.current;
                          if (f && targetId) void handleUpload(targetId, f);
                          e.target.value = "";
                        }}
                      />
                      <button
                        onClick={() => openEditItem(item)}
                        className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                        title={t("editItem")}
                      >
                        <Pencil className="w-4 h-4 text-text-muted" />
                      </button>
                      <button
                        onClick={async () => {
                          const res = await setResourceItemActive(item.id, !item.isActive);
                          if (!res.ok) setError(res.error);
                          else reloadItems();
                        }}
                        className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                        title={item.isActive ? t("inactive") : t("active")}
                      >
                        <CheckCircle2
                          className={`w-4 h-4 ${item.isActive ? "text-accent" : "text-text-muted"}`}
                        />
                      </button>
                      <button
                        onClick={async () => {
                          if (!window.confirm(t("deleteItemConfirm"))) return;
                          const res = await deleteResourceItem(item.id);
                          if (!res.ok) setError(res.error);
                          else {
                            reloadItems();
                            flash(t("deleted"));
                          }
                        }}
                        className="p-2 rounded-lg hover:bg-red-50 transition-colors"
                        title={t("delete")}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </div>
                  {status === "uploading" && (
                    <p className="mt-2 text-xs text-text-muted">{t("uploading")}</p>
                  )}
                  {status === "done" && (
                    <p className="mt-2 text-xs text-accent">{t("fileUploaded")}</p>
                  )}
                  {status === "failed" && (
                    <p className="mt-2 text-xs text-red-500">{t("generalError")}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "categories" && (
        <>
          {categories.length === 0 && (
            <p className="text-sm text-text-muted text-center py-16">{t("emptyCategories")}</p>
          )}
          <div className="space-y-3">
            {categories.map((c) => (
              <div key={c.id} className="bg-surface border border-border rounded-xl p-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                    <FolderTree className="w-5 h-5 text-accent" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-text">{c.name}</h3>
                    <p className="text-xs text-text-muted mt-0.5">
                      {t("slug")}: {c.slug} · {t("order")}: {c.sortOrder} · {c.itemCount}{" "}
                      {t("itemsCount")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openEditCat(c)}
                      className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                      title={t("editCategory")}
                    >
                      <Pencil className="w-4 h-4 text-text-muted" />
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.confirm(t("deleteCategoryConfirm"))) return;
                        const res = await deleteResourceCategory(c.id);
                        if (!res.ok) setError(res.error);
                        else {
                          reloadAll();
                          flash(t("deleted"));
                        }
                      }}
                      className="p-2 rounded-lg hover:bg-red-50 transition-colors"
                      title={t("delete")}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ─── Item modal ─────────────────────────────────── */}
      {showItemForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-xl my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                {editingItem ? t("editItem") : t("newItem")}
              </h2>
              <button onClick={() => setShowItemForm(false)} className="p-1.5 rounded-lg hover:bg-surface-muted">
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldTitle")}</span>
                <input
                  value={itemForm.title}
                  onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldDescription")}</span>
                <textarea
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldType")}</span>
                  <select
                    value={itemForm.itemType}
                    onChange={(e) =>
                      setItemForm({
                        ...itemForm,
                        itemType: e.target.value as ResourceLibraryItemType,
                      })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  >
                    {RESOURCE_LIBRARY_ITEM_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {t(`type_${type}` as never)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldCategory")}</span>
                  <select
                    value={itemForm.categoryId}
                    onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  >
                    <option value="">{t("noCategory")}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldTags")}</span>
                <input
                  value={itemForm.tags}
                  onChange={(e) => setItemForm({ ...itemForm, tags: e.target.value })}
                  placeholder={t("tagsHint")}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              {itemForm.itemType === "LINK" && (
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldExternalUrl")}</span>
                  <input
                    type="url"
                    value={itemForm.externalUrl}
                    onChange={(e) => setItemForm({ ...itemForm, externalUrl: e.target.value })}
                    placeholder="https://…"
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                  <span className="text-[11px] text-text-muted mt-1 block">{t("linkHint")}</span>
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={itemForm.isActive}
                  onChange={(e) => setItemForm({ ...itemForm, isActive: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-text">{t("fieldActive")}</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowItemForm(false)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                onClick={() => void saveItem()}
                disabled={savingItem || !itemForm.title.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {savingItem && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Category modal ─────────────────────────────── */}
      {showCatForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-md my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                {editingCat ? t("editCategory") : t("newCategory")}
              </h2>
              <button onClick={() => setShowCatForm(false)} className="p-1.5 rounded-lg hover:bg-surface-muted">
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldName")}</span>
                <input
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldSlug")}</span>
                <input
                  value={catForm.slug}
                  onChange={(e) =>
                    setCatForm({
                      ...catForm,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                    })
                  }
                  placeholder="planning-templates"
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary font-mono"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldOrder")}</span>
                <input
                  type="number"
                  min={0}
                  value={catForm.sortOrder}
                  onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowCatForm(false)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                onClick={() => void saveCategory()}
                disabled={savingCat || !catForm.name.trim() || !catForm.slug.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {savingCat && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
