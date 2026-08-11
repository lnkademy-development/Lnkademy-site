"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/auth-client";
import Link from "next/link";
import { enrollCourse, isEnrolledInCourse } from "@/actions/enrollment";
import { getMyWalletBalance } from "@/actions/wallet";

interface EnrollButtonProps {
  courseId: string;
  price: number;
}

type ButtonState = "loading" | "idle" | "enrolling" | "enrolled" | "insufficient_balance" | "error";

export function EnrollButton({ courseId, price }: EnrollButtonProps) {
  const t = useTranslations();
  const { data: session } = useSession();
  const [state, setState] = useState<ButtonState>("loading");
  const [error, setError] = useState<string>("");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [bundleOnlyDiplomaSlug, setBundleOnlyDiplomaSlug] = useState<string | null>(null);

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
      await enrollCourse({ courseId });
      setState("enrolled");
    } catch (e: unknown) {
      let msg = t('course.enrollmentFailed');
      if (e instanceof Error) {
        msg = e.message;
      } else if (typeof e === "object" && e !== null && "message" in e) {
        msg = String((e as { message: unknown }).message);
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

  return (
    <button
      onClick={handleEnroll}
      disabled={state === "enrolling"}
      className="w-full py-3 px-4 bg-primary text-white rounded-lg font-semibold text-center hover:bg-primary-light transition-colors disabled:opacity-50"
    >
      {state === "enrolling" ? t('course.enrolling') : t('course.enrollPrice', { price: price.toLocaleString(), currency: 'EGP' })}
    </button>
  );
}
