"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  X,
  Loader2,
  User,
  Wallet,
  BookOpen,
  Clock,
  FileText,
  Star,
  DollarSign,
  ExternalLink,
  Tag,
  Layers,
} from "lucide-react";
import { getQueueItemDetail, approvePromoPurchase, rejectPromoPurchase, type QueueItemDetail } from "@/actions/admin";
import { approveAdvertisingPurchase, rejectAdvertisingPurchase } from "@/actions/advertising";
import { approveTopUpRequest, rejectTopUpRequest } from "@/actions/wallet";
import { approvePayoutRequest, rejectPayoutRequest } from "@/actions/payout";
import { publishCourse } from "@/actions/course";
import { publishDiploma } from "@/actions/diploma";
import { reviewInstructorApplication } from "@/actions/instructor";
import { reviewAffiliateApplication } from "@/actions/affiliate";

const TYPE_LABELS: Record<string, string> = {
  TOP_UP: "Top-Up Request",
  PAYOUT: "Payout Request",
  COURSE_REVIEW: "Course Review",
  DIPLOMA_REVIEW: "Diploma Review",
  INSTRUCTOR_APPLICATION: "Instructor Application",
  AFFILIATE_APPLICATION: "Affiliate Application",
  PROMO_PURCHASE: "Promo Purchase",
  ADVERTISING_PURCHASE: "Advertising Purchase",
};

const TYPE_COLORS: Record<string, string> = {
  TOP_UP: "bg-green-50 border-green-200 text-green-800",
  PAYOUT: "bg-blue-50 border-blue-200 text-blue-800",
  COURSE_REVIEW: "bg-purple-50 border-purple-200 text-purple-800",
  DIPLOMA_REVIEW: "bg-amber-50 border-amber-200 text-amber-800",
  INSTRUCTOR_APPLICATION: "bg-orange-50 border-orange-200 text-orange-800",
  AFFILIATE_APPLICATION: "bg-teal-50 border-teal-200 text-teal-800",
  PROMO_PURCHASE: "bg-pink-50 border-pink-200 text-pink-800",
  ADVERTISING_PURCHASE: "bg-indigo-50 border-indigo-200 text-indigo-800",
};

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between py-2 border-b border-border last:border-b-0">
      <span className="text-sm text-text-muted">{label}</span>
      <span className="text-sm font-medium text-text text-right">{value ?? "—"}</span>
    </div>
  );
}

function TopUpDetail({ data }: { data: Extract<QueueItemDetail, { type: "TOP_UP" }> }) {
  const r = data.request as Record<string, unknown>;
  const user = r.user as Record<string, unknown>;
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-green-600" /> Request Details
        </h3>
        <div className="space-y-0">
          <InfoRow label="Amount" value={<span className="text-green-600 font-bold">{Number(r.amount).toLocaleString()} EGP</span>} />
          <InfoRow label="Payment Method" value={String(r.paymentMethod)} />
          <InfoRow label="Transaction Ref" value={String(r.transactionRef || "—")} />
          <InfoRow label="Receipt URL" value={r.receiptUrl ? <a href={String(r.receiptUrl)} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">View Receipt <ExternalLink className="w-3 h-3" /></a> : "—"} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(r.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(r.createdAt)).toLocaleString()} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Requester
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(user.name)} />
          <InfoRow label="Email" value={String(user.email)} />
          <InfoRow label="User ID" value={<span className="font-mono text-xs">{String(user.id)}</span>} />
          <InfoRow label="Current Wallet Balance" value={<span className="text-green-600">{data.walletBalance.toLocaleString()} EGP</span>} />
        </div>
      </div>

      {data.recentTopUps.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-text-muted" /> Recent Top-Up History
          </h3>
          <div className="space-y-2">
            {data.recentTopUps.map((t: unknown) => {
              const tu = t as Record<string, unknown>;
              return (
                <div key={String(tu.id)} className="flex items-center justify-between py-2 border-b border-border last:border-b-0 text-sm">
                  <span className="text-text">{Number(tu.amount).toLocaleString()} EGP via {String(tu.paymentMethod)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${String(tu.status) === "APPROVED" ? "bg-green-100 text-green-700" : String(tu.status) === "REJECTED" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>
                    {String(tu.status)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function PayoutDetail({ data }: { data: Extract<QueueItemDetail, { type: "PAYOUT" }> }) {
  const r = data.request as Record<string, unknown>;
  const user = r.user as Record<string, unknown>;
  const totalEarnings = data.earningsHistory.reduce((sum: number, e: unknown) => sum + Number((e as Record<string, unknown>).amount), 0);
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-blue-600" /> Payout Request
        </h3>
        <div className="space-y-0">
          <InfoRow label="Amount" value={<span className="text-blue-600 font-bold">{Number(r.amount).toLocaleString()} EGP</span>} />
          <InfoRow label="Payment Method" value={String(r.paymentMethod)} />
          <InfoRow label="Payment Details" value={String(r.paymentDetails)} />
          <InfoRow label="Due By" value={r.dueBy ? new Date(String(r.dueBy)).toLocaleDateString() : "—"} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(r.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(r.createdAt)).toLocaleString()} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Instructor
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(user.name)} />
          <InfoRow label="Email" value={String(user.email)} />
          <InfoRow label="Wallet Balance" value={<span className="text-green-600">{data.walletBalance.toLocaleString()} EGP</span>} />
          <InfoRow label="Total Earnings (recent)" value={<span className="font-bold">{totalEarnings.toLocaleString()} EGP</span>} />
        </div>
      </div>

      {data.earningsHistory.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-text-muted" /> Earnings Ledger
          </h3>
          <div className="space-y-2">
            {data.earningsHistory.map((e: unknown) => {
              const entry = e as Record<string, unknown>;
              return (
                <div key={String(entry.id)} className="flex items-center justify-between py-2 border-b border-border last:border-b-0 text-sm">
                  <div>
                    <span className="text-green-600 font-medium">+{Number(entry.amount).toLocaleString()} EGP</span>
                    <span className="text-text-muted ml-2">{String(entry.description)}</span>
                  </div>
                  <span className="text-text-muted text-xs">{new Date(String(entry.createdAt)).toLocaleDateString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data.payoutHistory.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Previous Payout Requests</h3>
          <div className="space-y-2">
            {data.payoutHistory.map((p: unknown) => {
              const ph = p as Record<string, unknown>;
              return (
                <div key={String(ph.id)} className="flex items-center justify-between py-2 border-b border-border last:border-b-0 text-sm">
                  <span className="text-text">{Number(ph.amount).toLocaleString()} EGP</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${String(ph.status) === "COMPLETED" ? "bg-green-100 text-green-700" : String(ph.status) === "REJECTED" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                    {String(ph.status)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function CourseReviewDetail({ data }: { data: Extract<QueueItemDetail, { type: "COURSE_REVIEW" }> }) {
  const c = data.course as Record<string, unknown>;
  const instructor = c.instructor as Record<string, unknown>;
  const category = c.category as Record<string, unknown>;
  const count = c._count as Record<string, number>;
  const profile = data.instructorProfile as Record<string, unknown> | null;
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-purple-600" /> Course Details
        </h3>
        <div className="space-y-0">
          <InfoRow label="Title" value={<span className="font-bold">{String(c.title)}</span>} />
          <InfoRow label="Slug" value={<span className="font-mono text-xs">{String(c.slug)}</span>} />
          <InfoRow label="Category" value={String(category.name)} />
          <InfoRow label="Language" value={String(c.language)} />
          <InfoRow label="Level" value={String(c.level)} />
          <InfoRow label="Price" value={c.price ? `${Number(c.price).toLocaleString()} EGP` : "Free"} />
          <InfoRow label="Modules" value={String(count.modules)} />
          <InfoRow label="Enrollments" value={String(count.enrollments)} />
          <InfoRow label="Reviews" value={String(count.reviews)} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(c.status)}</span>} />
          <InfoRow label="Created" value={new Date(String(c.createdAt)).toLocaleString()} />
        </div>
        {typeof c.description === "string" && c.description && (
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-sm text-text-muted mb-2">Description:</p>
            <div className="text-sm text-text bg-surface-muted rounded-lg p-3 max-h-48 overflow-y-auto whitespace-pre-wrap">{String(c.description)}</div>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Instructor
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(instructor.name)} />
          <InfoRow label="Email" value={String(instructor.email)} />
          {profile && (
            <>
              <InfoRow label="Bio" value={<span className="max-w-xs text-right">{String(profile.bio || "—")}</span>} />
              <InfoRow label="Experience" value={String(profile.experience || "—")} />
              <InfoRow label="Verified" value={profile.verified ? <span className="text-green-600">Yes</span> : "No"} />
            </>
          )}
        </div>
      </div>

      {data.modules.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Syllabus ({data.modules.length} modules)</h3>
          <div className="space-y-3">
            {data.modules.map((m: unknown) => {
              const mod = m as Record<string, unknown>;
              const lessons = mod.lessons as Array<Record<string, unknown>>;
              return (
                <div key={String(mod.id)} className="border border-border rounded-lg p-3">
                  <p className="font-medium text-text text-sm">{String(mod.title)}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {lessons.map((l) => (
                      <span key={String(l.id)} className="px-1.5 py-0.5 bg-surface-muted rounded text-xs text-text-muted">
                        {String(l.title)} {l.isPreview ? "(preview)" : ""}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data.reviews.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4 flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-500" /> Reviews ({data.reviews.length})
          </h3>
          <div className="space-y-3">
            {data.reviews.map((rev: unknown) => {
              const r = rev as Record<string, unknown>;
              const u = r.user as Record<string, unknown>;
              return (
                <div key={String(r.id)} className="border border-border rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-text">{String(u.name)}</span>
                    <span className="text-xs text-yellow-600">{"★".repeat(Number(r.score))}</span>
                  </div>
                  <p className="text-xs text-text-muted">{String(r.comment || "")}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function InstructorApplicationDetail({ data }: { data: Extract<QueueItemDetail, { type: "INSTRUCTOR_APPLICATION" }> }) {
  const app = data.application as Record<string, unknown>;
  const user = app.user as Record<string, unknown>;
  const payload = (typeof app.payload === "object" && app.payload !== null ? app.payload : {}) as Record<string, unknown>;
  const profile = data.existingProfile as Record<string, unknown> | null;
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-orange-600" /> Application
        </h3>
        <div className="space-y-0">
          <InfoRow label="Applicant" value={String(user.name)} />
          <InfoRow label="Email" value={String(user.email)} />
          <InfoRow label="User ID" value={<span className="font-mono text-xs">{String(user.id)}</span>} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(app.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(app.createdAt)).toLocaleString()} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4">Application Details (from payload)</h3>
        <div className="space-y-0">
          <InfoRow label="Bio" value={<span className="max-w-xs text-right">{String(payload.bio || "—")}</span>} />
          <InfoRow label="Experience" value={String(payload.experience || "—")} />
          <InfoRow label="Domains" value={String(payload.domains || "—")} />
          <InfoRow label="CV URL" value={payload.cvUrl ? <a href={String(payload.cvUrl)} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">View CV <ExternalLink className="w-3 h-3" /></a> : "—"} />
          <InfoRow label="Social Links" value={payload.socialLinks ? <span className="text-xs">{JSON.stringify(payload.socialLinks)}</span> : "—"} />
        </div>
      </div>

      {profile && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Existing Instructor Profile (if any)</h3>
          <div className="space-y-0">
            <InfoRow label="Bio" value={String(profile.bio || "—")} />
            <InfoRow label="Experience" value={String(profile.experience || "—")} />
            <InfoRow label="Verified" value={profile.verified ? <span className="text-green-600">Yes</span> : "No"} />
          </div>
        </div>
      )}
    </div>
  );
}

function AffiliateApplicationDetail({ data }: { data: Extract<QueueItemDetail, { type: "AFFILIATE_APPLICATION" }> }) {
  const app = data.application as Record<string, unknown>;
  const user = app.user as Record<string, unknown>;
  const payload = (typeof app.payload === "object" && app.payload !== null ? app.payload : {}) as Record<string, unknown>;
  const profile = data.existingProfile as Record<string, unknown> | null;
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-teal-600" /> Application
        </h3>
        <div className="space-y-0">
          <InfoRow label="Applicant" value={String(user.name)} />
          <InfoRow label="Email" value={String(user.email)} />
          <InfoRow label="User ID" value={<span className="font-mono text-xs">{String(user.id)}</span>} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(app.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(app.createdAt)).toLocaleString()} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4">Motivation</h3>
        <div className="text-sm text-text bg-surface-muted rounded-lg p-3 max-h-48 overflow-y-auto whitespace-pre-wrap">
          {String(payload.motivation || "—")}
        </div>
      </div>

      {profile && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Existing Affiliate Profile</h3>
          <div className="space-y-0">
            <InfoRow label="Referral Code" value={<span className="font-mono text-xs">{String(profile.referralCode || "—")}</span>} />
            <InfoRow label="Clicks" value={String(profile.clicks ?? 0)} />
            <InfoRow label="Total Referrals" value={String(profile.totalReferrals ?? 0)} />
            <InfoRow label="Total Commission" value={`${Number(profile.totalCommission ?? 0).toLocaleString()} EGP`} />
          </div>
        </div>
      )}
    </div>
  );
}

function PromoPurchaseDetail({
  data,
  editedCode,
  onEditedCodeChange,
}: {
  data: Extract<QueueItemDetail, { type: "PROMO_PURCHASE" }>;
  editedCode: string;
  onEditedCodeChange: (val: string) => void;
}) {
  const p = data.purchase as Record<string, unknown>;
  const instructor = p.instructor as Record<string, unknown>;
  const course = p.course as Record<string, unknown>;
  const tier = p.validityTier as Record<string, unknown>;
  const bd = data.pricingBreakdown as Record<string, unknown> | null;
  const profile = data.instructorProfile as Record<string, unknown> | null;

  useEffect(() => {
    if (p.proposedCode && !editedCode) {
      onEditedCodeChange(String(p.proposedCode));
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-pink-600" /> Promo Purchase
        </h3>
        <div className="space-y-0">
          <InfoRow label="Course" value={<Link href={`/courses/${String(course.slug)}`} className="text-primary hover:underline flex items-center gap-1">{String(course.title)} <ExternalLink className="w-3 h-3" /></Link>} />
          <InfoRow label="Validity Tier" value={String(tier.label)} />
          <InfoRow label="Months" value={String(tier.months)} />
          <InfoRow label="Student Count" value={String(p.studentCount)} />
          <InfoRow label="Package Price" value={<span className="text-pink-600 font-bold">{Number(p.packagePrice).toLocaleString()} EGP</span>} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(p.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(p.createdAt)).toLocaleString()} />
        </div>
      </div>

      {/* Proposed / Edited Code */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <Tag className="w-5 h-5 text-primary" /> Promo Code
        </h3>
        <div className="space-y-3">
          {p.proposedCode ? (
            <div>
              <p className="text-xs text-text-muted mb-1">Proposed by instructor</p>
              <p className="font-mono text-sm text-text bg-surface-muted rounded-lg px-3 py-2 inline-block">{String(p.proposedCode)}</p>
            </div>
          ) : (
            <p className="text-sm text-text-muted">No code proposed</p>
          )}
          <div>
            <label className="block text-xs font-semibold text-text mb-1">Admin override (leave as-is to use proposed)</label>
            <input
              type="text"
              value={editedCode}
              onChange={(e) => onEditedCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
              placeholder="Enter code or keep proposed"
              maxLength={30}
              className="w-full max-w-sm bg-surface border border-border rounded-xl px-3 py-2 text-text font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>
      </div>

      {bd && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Pricing Breakdown</h3>
          <div className="bg-surface-muted rounded-lg p-4 font-mono text-sm space-y-1">
            <p className="text-text-muted">Formula: [baseFee + (perHourFee × hours)] × students × multiplier</p>
            <p className="text-text">= [{String(bd.baseFee)} + ({String(bd.perHourFee)} × hours)] × {String(bd.studentCount)} × {String(bd.validityMultiplier)}</p>
            <p className="text-pink-600 font-bold mt-2">= {Number(bd.packagePrice).toLocaleString()} EGP</p>
          </div>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Instructor
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(instructor.name)} />
          <InfoRow label="Email" value={String(instructor.email)} />
          {profile && (
            <>
              <InfoRow label="Bio" value={<span className="max-w-xs text-right">{String(profile.bio || "—")}</span>} />
              <InfoRow label="Verified" value={profile.verified ? <span className="text-green-600">Yes</span> : "No"} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AdvertisingPurchaseDetail({
  data,
}: {
  data: Extract<QueueItemDetail, { type: "ADVERTISING_PURCHASE" }>;
}) {
  const p = data.purchase as Record<string, unknown>;
  const instructor = p.instructor as Record<string, unknown>;
  const course = p.course as Record<string, unknown>;
  const plan = p.plan as Record<string, unknown>;
  const profile = data.instructorProfile as Record<string, unknown> | null;

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-indigo-600" /> Advertising Purchase
        </h3>
        <div className="space-y-0">
          <InfoRow label="Course" value={<Link href={`/courses/${String(course.slug)}`} className="text-primary hover:underline flex items-center gap-1">{String(course.title)} <ExternalLink className="w-3 h-3" /></Link>} />
          <InfoRow label="Plan" value={String(plan.name)} />
          <InfoRow label="Ad Type" value={String(plan.adType ?? "").replace(/_/g, " ")} />
          <InfoRow label="Duration" value={`${String(plan.durationDays)} day(s)`} />
          <InfoRow label="Price (snapshot)" value={<span className="text-indigo-600 font-bold">{Number(p.price).toLocaleString()} EGP</span>} />
          <InfoRow label="Current plan price" value={<span className="text-text font-semibold">{Number(plan.price).toLocaleString()} EGP</span>} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(p.status)}</span>} />
          <InfoRow label="Submitted" value={new Date(String(p.createdAt)).toLocaleString()} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Instructor
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(instructor.name)} />
          <InfoRow label="Email" value={String(instructor.email)} />
          {profile && (
            <InfoRow label="Bio" value={<span className="max-w-xs text-right">{String(profile.bio || "—")}</span>} />
          )}
        </div>
      </div>
    </div>
  );
}

function DiplomaReviewDetail({ data }: { data: Extract<QueueItemDetail, { type: "DIPLOMA_REVIEW" }> }) {
  const d = data.diploma as Record<string, unknown>;
  const instructor = d.instructor as Record<string, unknown>;
  const count = d._count as Record<string, number>;
  const profile = data.instructorProfile as Record<string, unknown> | null;
  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <Layers className="w-5 h-5 text-amber-600" /> Diploma Details
        </h3>
        <div className="space-y-0">
          <InfoRow label="Title" value={<span className="font-bold">{String(d.title)}</span>} />
          <InfoRow label="Slug" value={<span className="font-mono text-xs">{String(d.slug)}</span>} />
          <InfoRow label="Pricing Policy" value={String(d.pricingPolicy)} />
          <InfoRow label="Price" value={d.price !== null && d.price !== undefined ? `${Number(d.price).toLocaleString()} EGP` : "Free"} />
          <InfoRow label="Courses" value={String(count.courses)} />
          <InfoRow label="Enrollments" value={String(count.enrollments)} />
          <InfoRow label="Status" value={<span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{String(d.status)}</span>} />
          <InfoRow label="Created" value={new Date(String(d.createdAt)).toLocaleString()} />
        </div>
        {typeof d.description === "string" && d.description && (
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-sm text-text-muted mb-2">Description:</p>
            <div className="text-sm text-text bg-surface-muted rounded-lg p-3 max-h-48 overflow-y-auto whitespace-pre-wrap">{String(d.description)}</div>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="font-bold text-text mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-text-muted" /> Instructor
        </h3>
        <div className="space-y-0">
          <InfoRow label="Name" value={String(instructor.name)} />
          <InfoRow label="Email" value={String(instructor.email)} />
          {profile && (
            <InfoRow label="Verified" value={profile.verified ? <span className="text-green-600">Yes</span> : "No"} />
          )}
        </div>
      </div>

      {data.courses.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <h3 className="font-bold text-text mb-4">Component Courses ({data.courses.length})</h3>
          <div className="space-y-2">
            {data.courses.map((c: unknown) => {
              const dc = c as Record<string, unknown>;
              const course = dc.course as Record<string, unknown>;
              return (
                <div key={String(dc.courseId)} className="flex items-center justify-between border border-border rounded-lg p-3 text-sm">
                  <div>
                    <span className="font-medium text-text">{String(course.title)}</span>
                    <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${String(course.status) === "PUBLISHED" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      {String(course.status)}
                    </span>
                  </div>
                  <span className="text-text-muted">
                    {course.price ? `${Number(course.price).toLocaleString()} EGP` : "Free"} · {String(course.enrolledCount)} students
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function QueueItemDetailPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = use(params);
  const [data, setData] = useState<QueueItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [editedCode, setEditedCode] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const detail = await getQueueItemDetail(type, id);
      setData(detail);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [type, id]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async () => {
    setProcessing(true);
    try {
      switch (type) {
        case "TOP_UP": await approveTopUpRequest({ topUpRequestId: id }); break;
        case "PAYOUT": await approvePayoutRequest({ payoutRequestId: id }); break;
        case "COURSE_REVIEW": await publishCourse({ courseId: id }); break;
        case "DIPLOMA_REVIEW": await publishDiploma({ diplomaId: id }); break;
        case "INSTRUCTOR_APPLICATION": await reviewInstructorApplication({ applicationId: id, decision: "APPROVED" }); break;
        case "AFFILIATE_APPLICATION": await reviewAffiliateApplication({ applicationId: id, decision: "APPROVED" }); break;
        case "PROMO_PURCHASE": await approvePromoPurchase({ promoPurchaseId: id, editedCode: editedCode || undefined }); break;
        case "ADVERTISING_PURCHASE": await approveAdvertisingPurchase({ advertisingPurchaseId: id }); break;
      }
      window.location.href = "/dashboard/admin/approval-queue";
    } catch (e) {
      setError(String(e));
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    setProcessing(true);
    try {
      switch (type) {
        case "TOP_UP": await rejectTopUpRequest({ topUpRequestId: id, reason: rejectReason || "Rejected by admin" }); break;
        case "PAYOUT": await rejectPayoutRequest({ payoutRequestId: id, reason: rejectReason || "Rejected by admin" }); break;
        case "INSTRUCTOR_APPLICATION": await reviewInstructorApplication({ applicationId: id, decision: "REJECTED", rejectionReason: rejectReason || undefined }); break;
        case "AFFILIATE_APPLICATION": await reviewAffiliateApplication({ applicationId: id, decision: "REJECTED", rejectionReason: rejectReason || undefined }); break;
        case "PROMO_PURCHASE": await rejectPromoPurchase({ promoPurchaseId: id, reason: rejectReason || "Rejected by admin" }); break;
        case "ADVERTISING_PURCHASE": await rejectAdvertisingPurchase({ advertisingPurchaseId: id, reason: rejectReason || "Rejected by admin" }); break;
      }
      window.location.href = "/dashboard/admin/approval-queue";
    } catch (e) {
      setError(String(e));
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link href="/dashboard/admin/approval-queue" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to Queue
        </Link>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link href="/dashboard/admin/approval-queue" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to Queue
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-sm font-medium border ${TYPE_COLORS[type] || "bg-gray-50 border-gray-200 text-gray-800"}`}>
            {TYPE_LABELS[type] || type}
          </span>
          <h1 className="text-2xl font-bold text-text">{TYPE_LABELS[type]} Detail</h1>
        </div>

        {type !== "COURSE_REVIEW" && type !== "DIPLOMA_REVIEW" && (
          <div className="flex items-center gap-2">
            {rejecting ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Rejection reason"
                  className="w-48 px-3 py-1.5 border border-border rounded-lg bg-surface text-text text-sm"
                  autoFocus
                />
                <button
                  onClick={handleReject}
                  disabled={processing}
                  className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Reject"}
                </button>
                <button
                  onClick={() => { setRejecting(false); setRejectReason(""); }}
                  className="px-3 py-1.5 text-sm text-text-muted hover:text-text"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={handleApprove}
                  disabled={processing}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {type === "INSTRUCTOR_APPLICATION" || type === "AFFILIATE_APPLICATION" ? "Approve Application" : type === "PROMO_PURCHASE" ? "Approve Purchase" : type === "ADVERTISING_PURCHASE" ? "Approve & Activate" : "Approve"}
                </button>
                <button
                  onClick={() => setRejecting(true)}
                  disabled={processing}
                  className="flex items-center gap-1.5 px-4 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  <X className="w-4 h-4" />
                  Reject
                </button>
              </>
            )}
          </div>
        )}

        {type === "COURSE_REVIEW" && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleApprove}
              disabled={processing}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Publish Course
            </button>
          </div>
        )}

        {type === "DIPLOMA_REVIEW" && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleApprove}
              disabled={processing}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Publish Diploma
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">dismiss</button>
        </div>
      )}

      {data?.type === "TOP_UP" && <TopUpDetail data={data} />}
      {data?.type === "PAYOUT" && <PayoutDetail data={data} />}
      {data?.type === "COURSE_REVIEW" && <CourseReviewDetail data={data} />}
      {data?.type === "DIPLOMA_REVIEW" && <DiplomaReviewDetail data={data} />}
      {data?.type === "INSTRUCTOR_APPLICATION" && <InstructorApplicationDetail data={data} />}
      {data?.type === "AFFILIATE_APPLICATION" && <AffiliateApplicationDetail data={data} />}
      {data?.type === "PROMO_PURCHASE" && <PromoPurchaseDetail data={data} editedCode={editedCode} onEditedCodeChange={setEditedCode} />}
      {data?.type === "ADVERTISING_PURCHASE" && <AdvertisingPurchaseDetail data={data} />}
    </div>
  );
}
