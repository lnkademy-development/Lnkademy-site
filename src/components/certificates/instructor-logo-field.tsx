"use client";

import { useRef, useState } from "react";
import { Loader2, Upload, Trash2, Image as ImageIcon } from "lucide-react";

interface InstructorLogoFieldProps {
  scope: "course" | "diploma";
  scopeId: string;
  includeLogo: boolean;
  logoKey: string | null;
  onIncludeChange: (value: boolean) => void;
  onLogoKeyChange: (key: string | null) => void;
}

/**
 * Instructor's own logo on issued certificates — one-time preference per
 * course/diploma. The file uploads through the storage abstraction and the
 * returned key is persisted on the course/diploma row; it renders in the
 * top-right corner of the certificate PDF when both the flag and key exist.
 */
export default function InstructorLogoField({
  scope,
  scopeId,
  includeLogo,
  logoKey,
  onIncludeChange,
  onLogoKeyChange,
}: InstructorLogoFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      formData.append("scope", scope);
      formData.append("scopeId", scopeId);
      formData.append("file", file);
      const res = await fetch("/api/certificate-logo/instructor", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed. Please try again.");
        return;
      }
      onLogoKeyChange(data.key as string);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <label className="flex items-start gap-2 text-sm text-text cursor-pointer">
        <input
          type="checkbox"
          checked={includeLogo}
          onChange={(e) => onIncludeChange(e.target.checked)}
          className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary"
        />
        <span>
          Include my logo on issued certificates (rendered top-right, max ~20mm
          wide, inside the border frame).
        </span>
      </label>

      {includeLogo && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {logoKey && (
              <img
                src={`/api/storage/signed?key=${encodeURIComponent(logoKey)}`}
                alt="Instructor logo preview"
                className="h-12 max-w-[160px] object-contain border border-border rounded-md bg-surface"
              />
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface disabled:opacity-50 transition-colors"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {logoKey ? "Replace logo" : "Upload logo"}
            </button>
            {logoKey && (
              <button
                type="button"
                onClick={() => onLogoKeyChange(null)}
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
          {!logoKey && (
            <p className="flex items-center gap-1.5 text-xs text-text-muted">
              <ImageIcon className="w-3.5 h-3.5" />
              No logo uploaded yet — without one, only the LNKADEMY platform logo appears.
            </p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </>
      )}
    </div>
  );
}
