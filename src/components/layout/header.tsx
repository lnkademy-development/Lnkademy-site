"use client";

import { useSession, signOut } from "@/lib/auth-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, User, LayoutDashboard, ChevronDown, Menu, CircleUser } from "lucide-react";
import Image from "next/image";
import { useState, useCallback, useEffect, useRef } from "react";
import { ExploreMegaMenu } from "./explore-mega-menu";
import { MobileMenu } from "./mobile-menu";
import { NotificationsBell } from "./notifications-bell";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { getUserRoles, type UserRole } from "@/actions/auth";
import { VOLUNTEER_ROLES } from "@/lib/routes";

export function Header() {
  const t = useTranslations("nav");
  const { data: session } = useSession();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (session?.user?.id) {
      getUserRoles().then(setRoles);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        userMenuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [menuOpen]);

  const profileHref = (() => {
    if (!session?.user) return "/dashboard";
    const hasInstructorRole = roles.some((r) => r.role === "INSTRUCTOR");
    if (hasInstructorRole) return `/instructors/${session.user.id}`;
    const isVolunteer = roles.some((r) =>
      (VOLUNTEER_ROLES as readonly string[]).includes(r.role)
    );
    if (isVolunteer) return "/dashboard/volunteer/profile";
    return `/u/${(session.user as Record<string, unknown>).username}`;
  })();

  const handleSignOut = useCallback(async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await signOut();
    router.push("/");
  }, [router]);

  return (
    <>
      <header className="border-b border-border bg-surface sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2">
            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 -ms-2 shrink-0 rounded-lg hover:bg-surface-muted transition-colors"
              aria-label={t("menu")}
            >
              <Menu className="w-5 h-5 text-text" />
            </button>

            <Link href="/" className="flex items-center gap-2 min-w-0 shrink-0">
              <Image
                src="/lnkademy-logo.png"
                alt="LNKADEMY"
                width={36}
                height={36}
                className="rounded-lg"
                priority
              />
              <span className="text-base sm:text-xl font-bold text-primary whitespace-nowrap">LNKADEMY</span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-6">
              <ExploreMegaMenu />
            </nav>

            <div className="flex items-center gap-1 sm:gap-3 md:gap-4 min-w-0">
              <span className="hidden min-[375px]:block">
                <LanguageSwitcher />
              </span>
              <span className="hidden sm:block">
                <ThemeToggle />
              </span>
              {session && <NotificationsBell />}
              {session ? (
                <div className="relative">
                  <button
                    ref={userMenuButtonRef}
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-2 px-2 sm:px-3 py-2 rounded-lg hover:bg-surface-muted transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-medium">
                      {session.user.name?.charAt(0)?.toUpperCase() ?? "U"}
                    </div>
                    <span className="hidden sm:block text-sm font-medium text-text">
                      {session.user.name}
                    </span>
                    <ChevronDown
                      className={`hidden sm:block w-4 h-4 text-text-muted transition-transform duration-200 ${
                        menuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {menuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setMenuOpen(false)}
                      />
                      <div
                        role="menu"
                        aria-label={t("account")}
                        className="absolute right-0 mt-2 w-56 bg-surface rounded-lg shadow-lg border border-border z-50 py-1"
                      >
                        <div className="px-4 py-2 border-b border-border">
                          <p className="text-sm font-medium text-text">{session.user.name}</p>
                          <p className="text-xs text-text-muted">{session.user.email}</p>
                        </div>
                        <Link
                          href={profileHref}
                          role="menuitem"
                          className="flex items-center gap-2 px-4 py-2 text-sm text-text hover:bg-surface-muted transition-colors"
                          onClick={() => setMenuOpen(false)}
                        >
                          <CircleUser className="w-4 h-4" />
                          {t("profile")}
                        </Link>
                        <Link
                          href="/dashboard"
                          role="menuitem"
                          className="flex items-center gap-2 px-4 py-2 text-sm text-text hover:bg-surface-muted transition-colors"
                          onClick={() => setMenuOpen(false)}
                        >
                          <LayoutDashboard className="w-4 h-4" />
                          {t("dashboard")}
                        </Link>
                        <Link
                          href="/dashboard/wallet"
                          role="menuitem"
                          className="flex items-center gap-2 px-4 py-2 text-sm text-text hover:bg-surface-muted transition-colors"
                          onClick={() => setMenuOpen(false)}
                        >
                          <User className="w-4 h-4" />
                          {t("wallet")}
                        </Link>
                        <button
                          onClick={handleSignOut}
                          role="menuitem"
                          className="flex items-center gap-2 w-full px-4 py-2 text-sm text-error hover:bg-surface-muted transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          {t("signOut")}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                // Below sm the two CTAs do not fit beside the logo, the language
                // switcher and the theme toggle: they wrapped and overlapped at
                // 360-430px. The mobile menu already carries both links, so they
                // are hidden here and shown from sm upwards.
                <div className="hidden sm:flex items-center gap-3">
                  <Link
                    href="/sign-in"
                    className="px-3 sm:px-4 py-2 text-sm font-medium text-text hover:text-primary transition-colors whitespace-nowrap"
                  >
                    {t("signIn")}
                  </Link>
                  <Link
                    href="/sign-up"
                    className="px-3 sm:px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-light transition-colors whitespace-nowrap"
                  >
                    {t("getStarted")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <MobileMenu
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        session={session ?? null}
        onSignOut={handleSignOut}
        profileHref={profileHref}
      />
    </>
  );
}
