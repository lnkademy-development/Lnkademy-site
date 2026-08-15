"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Upload, Trash2 } from "lucide-react";

interface PlatformLogoState {
  key: string | null;
  url: string | null;
}

/**
 * Super-Admin-managed LNKADEMY platform logo — the default/base branding
 * rendered on every certificate type. Stored as a global PlatformSetting and
 * applied at issuance time; this panel uploads/removes the storage key.
 */
export function PlatformLogoManager() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<PlatformLogoState>({ key: null, url: null });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/certificate-logo/platform");
      if (!res.ok) throw new Error("Failed to load platform logo");
      const data = await res.json();
      setState({ key: data.key ?? null, url: data.url ?? null });
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Unsupported file type. Use PNG, JPG, or WEBP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Logo must be 2MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/certificate-logo/platform", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed. Please try again.");
        return;
      }
      setState({ key: data.key as string, url: data.url as string });
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setError(null);
    try {
      const res = await fetch("/api/certificate-logo/platform", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove platform logo");
      setState({ key: null, url: null });
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <div className="bg-surface border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-1">
        <ImageIcon className="w-5 h-5 text-primary" />
        <h2 className="text-base font-semibold text-text">LNKADEMY Platform Logo</h2>
      </div>
      <p className="text-sm text-text-muted mb-4">
        Super-Admin managed. This logo renders as the default branding at the top-center of
        every certificate type (course, volunteer, program, diploma) when uploaded.
      </p>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading logo…
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          {state.url ? (
            <img
              src={state.url}
              alt="LNKADEMY platform logo preview"
              className="h-16 max-w-[200px] object-contain border border-border rounded-md bg-white p-1"
            />
          ) : (
            <div className="flex items-center justify-center h-16 w-[200px] border border-dashed border-border rounded-md text-xs text-text-muted">
              No platform logo
            </div>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted disabled:opacity-50 transition-colors"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {state.url ? "Replace logo" : "Upload logo"}
            </button>
            {state.url && (
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:text-red-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Remove logo
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        </div>
      )}
    </div>
  );
}
