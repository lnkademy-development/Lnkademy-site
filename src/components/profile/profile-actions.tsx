"use client";

import { useSession } from "@/lib/auth-client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Share2, Check, X, Camera, Loader2 } from "lucide-react";
import { getMyProfile, updateMyProfile, updateMyAvatar } from "@/actions/profile";
import type { MyProfileData } from "@/actions/profile";

interface ProfileActionsProps {
  ownerId: string;
  profileUrl: string;
  profileType: "student" | "instructor";
}

export function ProfileActions({ ownerId, profileUrl, profileType }: ProfileActionsProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const isOwner = session?.user?.id === ownerId;

  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const handleShare = useCallback(async () => {
    const fullUrl = typeof window !== "undefined"
      ? `${window.location.origin}${profileUrl}`
      : profileUrl;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const input = document.createElement("input");
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [profileUrl]);

  return (
    <>
      <div className="flex items-center gap-2">
        {isOwner && (
          <button
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit profile
          </button>
        )}
        <button
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          {copied ? "Copied!" : "Share"}
        </button>
      </div>

      {editOpen && (
        <EditProfileModal
          profileType={profileType}
          onClose={() => {
            setEditOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

interface EditProfileModalProps {
  profileType: "student" | "instructor";
  onClose: () => void;
}

function EditProfileModal({ profileType, onClose }: EditProfileModalProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [profileData, setProfileData] = useState<MyProfileData | null>(null);

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [visible, setVisible] = useState(true);
  const [experience, setExperience] = useState("");
  const [domains, setDomains] = useState("");
  const [socialLinks, setSocialLinks] = useState<{ platform: string; url: string }[]>([]);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [hasAvatarChange, setHasAvatarChange] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getMyProfile().then((data) => {
      if (data) {
        setProfileData(data);
        setName(data.user.name);
        setAvatarPreview(data.user.avatarUrl);

        if (data.instructorProfile) {
          setBio(data.instructorProfile.bio);
          setExperience(data.instructorProfile.experience ?? "");
          setDomains(data.instructorProfile.domains.join(", "));
          const links = Object.entries(data.instructorProfile.socialLinks).map(
            ([platform, url]) => ({ platform, url })
          );
          setSocialLinks(links.length > 0 ? links : [{ platform: "website", url: "" }]);
        } else if (data.publicProfile) {
          setBio(data.publicProfile.bio);
          setVisible(data.publicProfile.visible);
        }
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!editOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const handleAvatarChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("Avatar must be 5MB or less");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      setAvatarPreview(result);
      setHasAvatarChange(true);

      setUploading(true);
      updateMyAvatar({ data: base64, contentType: file.type })
        .then((res) => {
          if (res.success && res.avatarUrl) {
            setAvatarPreview(res.avatarUrl);
            if (profileData) {
              setProfileData({
                ...profileData,
                user: { ...profileData.user, avatarUrl: res.avatarUrl },
              });
            }
          } else {
            setError(res.error ?? "Failed to upload avatar");
            setAvatarPreview(profileData?.user.avatarUrl ?? null);
          }
        })
        .catch(() => {
          setError("Failed to upload avatar");
          setAvatarPreview(profileData?.user.avatarUrl ?? null);
        })
        .finally(() => setUploading(false));
    };
    reader.readAsDataURL(file);
  }, [profileData]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);

    const domainsList = domains
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);

    const links: Record<string, string> = {};
    for (const link of socialLinks) {
      if (link.platform && link.url) {
        links[link.platform] = link.url;
      }
    }

    const result = await updateMyProfile({
      name,
      bio,
      visible: profileType === "student" ? visible : undefined,
      experience: profileType === "instructor" ? experience || null : undefined,
      domains: profileType === "instructor" ? domainsList : undefined,
      socialLinks: profileType === "instructor" ? links : undefined,
    });

    if (result.success) {
      setSuccess(true);
      setTimeout(() => onClose(), 1000);
    } else {
      setError(result.error ?? "Failed to update profile");
    }
    setSaving(false);
  }, [name, bio, visible, experience, domains, socialLinks, profileType, onClose]);

  const addSocialLink = useCallback(() => {
    setSocialLinks((prev) => [...prev, { platform: "website", url: "" }]);
  }, []);

  const removeSocialLink = useCallback((index: number) => {
    setSocialLinks((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const updateSocialLink = useCallback(
    (index: number, field: "platform" | "url", value: string) => {
      setSocialLinks((prev) =>
        prev.map((link, i) => (i === index ? { ...link, [field]: value } : link))
      );
    },
    []
  );

  const editOpen = !loading || profileData !== null;

  if (loading) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50">
        <div className="bg-surface rounded-xl p-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div
        ref={modalRef}
        className="bg-surface rounded-xl shadow-2xl border border-border w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-bold text-text">Edit Profile</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5 text-text-muted" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-error/10 text-error text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="px-3 py-2 rounded-lg bg-success/10 text-success text-sm">
              Profile updated successfully!
            </div>
          )}

          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold text-white overflow-hidden">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-text-muted">
                    {name.charAt(0)?.toUpperCase() ?? "U"}
                  </span>
                )}
              </div>
              {uploading && (
                <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </div>
              )}
            </div>
            <div>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border border-border text-text hover:bg-surface-muted transition-colors disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5" />
                Change avatar
              </button>
              <p className="text-xs text-text-muted mt-1">JPEG, PNG, WebP, or GIF. Max 5MB.</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              maxLength={100}
            />
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
              maxLength={2000}
              placeholder="Tell us about yourself..."
            />
            <p className="text-xs text-text-muted mt-1">{bio.length}/2000</p>
          </div>

          {/* Student-only: Visibility */}
          {profileType === "student" && (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-text">Public profile</p>
                <p className="text-xs text-text-muted">
                  Allow others to view your profile
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={visible}
                onClick={() => setVisible(!visible)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  visible ? "bg-primary" : "bg-border"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    visible ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          )}

          {/* Instructor-only: Experience */}
          {profileType === "instructor" && (
            <>
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Experience
                </label>
                <textarea
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
                  maxLength={5000}
                  placeholder="Describe your teaching and professional experience..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Domains
                </label>
                <input
                  type="text"
                  value={domains}
                  onChange={(e) => setDomains(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  placeholder="e.g. Web Development, React, TypeScript (comma-separated)"
                />
                <p className="text-xs text-text-muted mt-1">
                  Comma-separated list of teaching domains
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Social Links
                </label>
                <div className="space-y-2">
                  {socialLinks.map((link, index) => (
                    <div key={index} className="flex gap-2">
                      <select
                        value={link.platform}
                        onChange={(e) => updateSocialLink(index, "platform", e.target.value)}
                        className="w-32 px-2 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                      >
                        <option value="website">Website</option>
                        <option value="twitter">Twitter/X</option>
                        <option value="linkedin">LinkedIn</option>
                        <option value="youtube">YouTube</option>
                        <option value="github">GitHub</option>
                      </select>
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => updateSocialLink(index, "url", e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        placeholder="https://..."
                      />
                      {socialLinks.length > 1 && (
                        <button
                          onClick={() => removeSocialLink(index)}
                          className="p-2 rounded-lg hover:bg-surface-muted text-text-muted transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={addSocialLink}
                  className="mt-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  + Add link
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text rounded-lg hover:bg-surface-muted transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || success}
            className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-light transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {success ? "Saved!" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
