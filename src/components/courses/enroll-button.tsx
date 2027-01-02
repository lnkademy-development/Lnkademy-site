"use client";

import { useState, useEffect } from "react";
import { actionFailureMessage } from "@/lib/action-message";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/auth-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { enrollCourse, isEnrolledInCourse } from "@/actions/enrollment";
import { getMyWalletBalance } from "@/actions/wallet";
import { PromoInput, type AppliedPromo } from "@/components/checkout/promo-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface EnrollButtonProps {
  courseId: string;
  courseSlug: string;
  price: number;
}

type ButtonState = "loading" | "idle" | "enrolling" | "enrolled" | "insufficient_balance" | "error";

export function EnrollButton({ courseId, courseSlug, price }: EnrollButtonProps) {
  const t = useTranslations();
  const { data: session } = useSession();
  const router = useRouter();
  const [state, setState] = useState<ButtonState>("loading");
  const [error, setError] = useState<string>("");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [bundleOnlyDiplomaSlug, setBundleOnlyDiplomaSlug] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState<string | undefined>(undefined);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (!session) {
      setState("idle");
      return;
    }

    async function checkEnrollment() {
      try {
        const enrolled = await isEnrolledInCourse(courseId);
        if (enrolled) {
          setState("enrolled");
          return;
        }

        if (price > 0) {
          const wallet = await getMyWalletBalance();
          setWalletBalance(wallet.balance);
          if (wallet.balance < price) {
            setState("insufficient_balance");
          } else {
            setState("idle");
          }
        } else {
          setState("idle");
        }
      } catch {
        setState("idle");
      }
    }

    checkEnrollment();
  }, [session, courseId, price]);

  if (!session) {
    return (
      <Link
        href="/sign-in"
        className="block w-full py-3 px-4 bg-primary text-white rounded-lg font-semibold text-center hover:bg-primary-light transition-colors"
      >
        {t('course.signInToEnroll')}
      </Link>
    );
  }

  if (state === "loading") {
    return (
      <button
        disabled
        className="w-full py-3 px-4 bg-surface-muted text-text-muted rounded-lg font-semibold text-center cursor-not-allowed"
      >
        {t('common.loading')}
      </button>
    );
  }

  if (state === "enrolled") {
    return (
      <div className="w-full py-3 px-4 bg-success/15 text-success rounded-lg font-semibold text-center border border-success/30">
        ✓ {t('course.enrolled')}
      </div>
    );
  }

  if (state === "insufficient_balance") {
    return (
      <div className="space-y-2">
        <div className="w-full py-3 px-4 bg-error/10 text-error rounded-lg font-semibold text-center border border-error/30 text-sm">
          {t('course.insufficientBalance', { balance: walletBalance ?? "—", price, currency: 'EGP' })}
        </div>
        <Link
          href="/dashboard/wallet"
          className="block w-full py-2 px-4 bg-primary text-white rounded-lg font-medium text-center text-sm hover:bg-primary-light transition-colors"
        >
          {t('course.topUpWallet')}
        </Link>
        <PromoInput
          scopeKey={courseId}
          appliedPromo={appliedPromo}
          onPromoApplied={(promo) => {
            setAppliedPromo(promo);
            setPromoCode(promo?.code);
            if (walletBalance === null) return;
            if (promo) {
              const d =
                promo.discountType === "PERCENTAGE"
                  ? Math.round((price * promo.discountValue) / 100)
                  : Math.min(promo.discountValue, price);
              if (walletBalance >= Math.max(0, price - d)) setState("idle");
            } else if (walletBalance < price) {
              setState("insufficient_balance");
            }
          }}
        />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="space-y-2">
        <div className="w-full py-3 px-4 bg-error/10 text-error rounded-lg font-semibold text-center border border-error/30 text-sm">
          {error}
        </div>
        {bundleOnlyDiplomaSlug && (
          <Link
            href={`/diplomas/${bundleOnlyDiplomaSlug}`}
            className="block w-full py-2 px-4 bg-primary text-white rounded-lg font-medium text-center text-sm hover:bg-primary-light transition-colors"
          >
            {t('diploma.viewDiplomaShortCta')}
          </Link>
        )}
      </div>
    );
  }

  // idle — ready to enroll
  async function handleEnroll() {
    setState("enrolling");
    setError("");

    try {
      await enrollCourse({ courseId, promoCode });
      setState("enrolled");
      router.push(`/courses/${courseSlug}/learn`);
    } catch (e: unknown) {
      let msg =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String((e as { message: unknown }).message)
            : "";
      const friendly = actionFailureMessage(e, {
        rateLimited: t("errors.actions.rateLimited"),
        insufficientBalance: t("errors.actions.insufficientBalance"),
        fallback: t("course.enrollmentFailed"),
      });
      if (!/^(BUNDLE_ONLY|ALREADY_ENROLLED|INSUFFICIENT_BALANCE|CONFLICT|FORBIDDEN):/.test(msg)) {
        msg = friendly;
      }
      if (msg.includes("INSUFFICIENT_BALANCE")) {
        setState("insufficient_balance");
      } else {
        const match = msg.match(/^BUNDLE_ONLY:([^:]+):/);
        if (match) {
          setBundleOnlyDiplomaSlug(match[1]);
          msg = msg.slice(match[0].length);
        } else {
          setBundleOnlyDiplomaSlug(null);
        }
        setError(msg);
        setState("error");
      }
    }
  }

  if (price === 0) {
    return (
      <button
        onClick={handleEnroll}
        disabled={state === "enrolling"}
        className="w-full py-3 px-4 bg-success text-white rounded-lg font-semibold text-center hover:bg-success-light transition-colors disabled:opacity-50"
      >
        {state === "enrolling" ? t('course.enrolling') : t('course.enrollForFree')}
      </button>
    );
  }

  const discountAmount = appliedPromo
    ? appliedPromo.discountType === "PERCENTAGE"
      ? Math.round((price * appliedPromo.discountValue) / 100)
      : Math.min(appliedPromo.discountValue, price)
    : 0;
  const finalPrice = Math.max(0, price - discountAmount);

  return (
    <div className="space-y-3">
      <button
        onClick={() => setShowConfirm(true)}
        disabled={state === "enrolling"}
        className="w-full py-3 px-4 bg-primary text-white rounded-lg font-semibold text-center hover:bg-primary-light transition-colors disabled:opacity-50"
      >
        {state === "enrolling" ? t('course.enrolling') : t('course.enrollPrice', { price: finalPrice.toLocaleString(), currency: 'EGP' })}
      </button>
      {discountAmount > 0 && (
        <p className="text-xs text-text-muted text-center line-through">
          {t('course.enrollPrice', { price: price.toLocaleString(), currency: 'EGP' })}
        </p>
      )}
      <PromoInput
        scopeKey={courseId}
        disabled={state === "enrolling"}
        appliedPromo={appliedPromo}
        onPromoApplied={(promo) => {
          setAppliedPromo(promo);
          setPromoCode(promo?.code);
          if (walletBalance === null) return;
          if (promo) {
            const d =
              promo.discountType === "PERCENTAGE"
                ? Math.round((price * promo.discountValue) / 100)
                : Math.min(promo.discountValue, price);
            if (walletBalance >= Math.max(0, price - d)) setState("idle");
          } else if (walletBalance < price) {
            setState("insufficient_balance");
          }
        }}
      />
      <ConfirmDialog
        open={showConfirm}
        title={t("wallet.confirmBuyTitle")}
        description={t("wallet.confirmBuyDesc", { amount: `${finalPrice.toLocaleString()} EGP` })}
        confirmLabel={price === 0 ? t("course.enrollForFree") : t("course.enrollPrice", { price: finalPrice.toLocaleString(), currency: "EGP" })}
        onConfirm={() => { setShowConfirm(false); handleEnroll(); }}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  );
}
