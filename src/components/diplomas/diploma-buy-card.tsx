"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/auth-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { purchaseDiploma } from "@/actions/diploma";
import { getMyWalletBalance } from "@/actions/wallet";
import { PromoInput, type AppliedPromo } from "@/components/checkout/promo-input";

interface DiplomaBuyCardProps {
  diplomaId: string;
  diplomaSlug: string;
  price: number;
  ownedCredit: number;
  componentCount: number;
  ownedComponentCount: number;
  alreadyEnrolled: boolean;
  firstCourseSlug: string | null;
}

type ButtonState =
  | "loading"
  | "idle"
  | "purchasing"
  | "enrolled"
  | "insufficient_balance"
  | "error";

export function DiplomaBuyCard({
  diplomaId,
  diplomaSlug,
  price,
  ownedCredit,
  componentCount,
  ownedComponentCount,
  alreadyEnrolled,
  firstCourseSlug,
}: DiplomaBuyCardProps) {
  const t = useTranslations();
  const router = useRouter();
  const { data: session } = useSession();
  const [state, setState] = useState<ButtonState>("loading");
  const [error, setError] = useState<string>("");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [promoCode, setPromoCode] = useState<string | undefined>(undefined);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);

  const finalPrice = Math.max(0, price - ownedCredit);
  const discountAmount = appliedPromo
    ? appliedPromo.discountType === "PERCENTAGE"
      ? Math.round((finalPrice * appliedPromo.discountValue) / 100)
      : Math.min(appliedPromo.discountValue, finalPrice)
    : 0;
  const payablePrice = Math.max(0, finalPrice - discountAmount);

  useEffect(() => {
    if (!session) {
      setState("idle");
      return;
    }
    if (alreadyEnrolled) {
      setState("enrolled");
      return;
    }

    async function check() {
      try {
        if (finalPrice > 0) {
          const wallet = await getMyWalletBalance();
          setWalletBalance(wallet.balance);
          setState(wallet.balance >= finalPrice ? "idle" : "insufficient_balance");
        } else {
          setState("idle");
        }
      } catch {
        setState("idle");
      }
    }
    check();
  }, [session, alreadyEnrolled, finalPrice]);

  if (!session) {
    return (
      <Link
        href="/sign-in"
        className="block w-full py-3 px-4 bg-primary text-white rounded-lg font-semibold text-center hover:bg-primary-light transition-colors"
      >
        {t("course.signInToEnroll")}
      </Link>
    );
  }

  if (state === "loading") {
    return (
      <button
        disabled
        className="w-full py-3 px-4 bg-surface-muted text-text-muted rounded-lg font-semibold text-center cursor-not-allowed"
      >
        {t("common.loading")}
      </button>
    );
  }

  if (state === "enrolled") {
    return (
      <div className="space-y-2">
        <div className="w-full py-3 px-4 bg-success/15 text-success rounded-lg font-semibold text-center border border-success/30">
          {t("diploma.enrolled")}
        </div>
        {firstCourseSlug ? (
          <Link
            href={`/courses/${firstCourseSlug}/learn`}
            className="block w-full py-2 px-4 bg-primary text-white rounded-lg font-medium text-center text-sm hover:bg-primary-light transition-colors"
          >
            {t("diploma.startLearning")}
          </Link>
        ) : (
          <Link
            href="/dashboard/enrollments"
            className="block w-full py-2 px-4 bg-primary text-white rounded-lg font-medium text-center text-sm hover:bg-primary-light transition-colors"
          >
            {t("diploma.goToMyCourses")}
          </Link>
        )}
      </div>
    );
  }

  if (state === "insufficient_balance") {
    return (
      <div className="space-y-2">
        <div className="w-full py-3 px-4 bg-error/10 text-error rounded-lg font-semibold text-center border border-error/30 text-sm">
          {t("diploma.insufficientBalance", {
            balance: walletBalance ?? "—",
            price: finalPrice.toLocaleString(),
            currency: "EGP",
          })}
        </div>
        <Link
          href="/dashboard/wallet"
          className="block w-full py-2 px-4 bg-primary text-white rounded-lg font-medium text-center text-sm hover:bg-primary-light transition-colors"
        >
          {t("course.topUpWallet")}
        </Link>
        <PromoInput
          scopeKey=""
          appliedPromo={appliedPromo}
          onPromoApplied={(promo) => {
            setAppliedPromo(promo);
            setPromoCode(promo?.code);
            if (walletBalance === null) return;
            if (promo) {
              const d =
                promo.discountType === "PERCENTAGE"
                  ? Math.round((finalPrice * promo.discountValue) / 100)
                  : Math.min(promo.discountValue, finalPrice);
              if (walletBalance >= Math.max(0, finalPrice - d)) setState("idle");
            } else if (walletBalance < finalPrice) {
              setState("insufficient_balance");
            }
          }}
        />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="w-full py-3 px-4 bg-error/10 text-error rounded-lg font-semibold text-center border border-error/30 text-sm">
        {error}
      </div>
    );
  }

  async function handlePurchase() {
    setState("purchasing");
    setError("");
    try {
      await purchaseDiploma({ diplomaId, promoCode });
      setState("enrolled");
      if (firstCourseSlug) {
        router.push(`/courses/${firstCourseSlug}/learn`);
      } else {
        router.refresh();
      }
    } catch (e: unknown) {
      let msg = t("diploma.purchaseFailed");
      if (e instanceof Error) msg = e.message;
      else if (typeof e === "object" && e !== null && "message" in e)
        msg = String((e as { message: unknown }).message);
      if (msg.includes("INSUFFICIENT_BALANCE")) setState("insufficient_balance");
      else {
        setError(msg);
        setState("error");
      }
    }
  }

  return (
    <div className="space-y-3">
      {ownedCredit > 0 && (
        <div className="text-xs text-text-muted bg-surface-muted rounded-lg p-3">
          {t("diploma.ownedCredit", {
            count: ownedComponentCount,
            credit: ownedCredit.toLocaleString(),
            currency: "EGP",
          })}
        </div>
      )}
      <button
        onClick={handlePurchase}
        disabled={state === "purchasing"}
        className="w-full py-3 px-4 bg-primary text-white rounded-lg font-semibold text-center hover:bg-primary-light transition-colors disabled:opacity-50"
      >
        {state === "purchasing"
          ? t("diploma.purchasing")
          : payablePrice === 0
            ? t("diploma.enrollFree")
            : t("diploma.purchasePrice", {
                price: payablePrice.toLocaleString(),
                currency: "EGP",
              })}
      </button>
      {discountAmount > 0 && (
        <p className="text-xs text-text-muted text-center line-through">
          {t("diploma.purchasePrice", {
            price: finalPrice.toLocaleString(),
            currency: "EGP",
          })}
        </p>
      )}
      <PromoInput
        scopeKey=""
        disabled={state === "purchasing"}
        appliedPromo={appliedPromo}
        onPromoApplied={(promo) => {
          setAppliedPromo(promo);
          setPromoCode(promo?.code);
          if (walletBalance === null) return;
          if (promo) {
            const d =
              promo.discountType === "PERCENTAGE"
                ? Math.round((finalPrice * promo.discountValue) / 100)
                : Math.min(promo.discountValue, finalPrice);
            if (walletBalance >= Math.max(0, finalPrice - d)) setState("idle");
          } else if (walletBalance < finalPrice) {
            setState("insufficient_balance");
          }
        }}
      />
      {price > 0 && finalPrice < price && (
        <p className="text-xs text-text-muted text-center line-through">
          {t("diploma.originalPrice", { price: price.toLocaleString(), currency: "EGP" })}
        </p>
      )}
    </div>
  );
}
