"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  Bookmark,
  Bell,
  CalendarDays,
  Camera,
  CircleUserRound,
  History,
  House,
  Layers2,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Shirt,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { User } from "@/lib/types";
import { postJson } from "@/lib/client";
import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/components/ui";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Shirt;
  match?: (path: string) => boolean;
};

const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: House },
  {
    href: "/wardrobe",
    label: "Wardrobe",
    icon: Shirt,
    match: (path) =>
      path === "/wardrobe" ||
      (path.startsWith("/wardrobe/") && path !== "/wardrobe/new"),
  },
  {
    href: "/outfits/generate",
    label: "Outfits",
    icon: Layers2,
    match: (path) => path.startsWith("/outfits"),
  },
  { href: "/stylist", label: "Stylist", icon: Sparkles },
];

const SECONDARY_NAV: NavItem[] = [
  { href: "/saved", label: "Saved looks", icon: Bookmark },
  { href: "/tryon", label: "Try on", icon: Camera },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/history", label: "History", icon: History },
  { href: "/community", label: "Community", icon: Users },
];

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Explore", items: PRIMARY_NAV },
  {
    title: "Your wardrobe",
    items: [
      { href: "/wardrobe/new", label: "Add clothing", icon: Plus },
      ...SECONDARY_NAV,
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/profile", label: "Profile", icon: CircleUserRound },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5f3ef]";

function active(pathname: string, item: NavItem) {
  return item.match
    ? item.match(pathname)
    : pathname === item.href ||
        (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
}

export function AppShell({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const background = backgroundRef.current;
    const dialog = dialogRef.current;
    const previousFocus =
      triggerRef.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousInert = background?.inert ?? false;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    if (background) background.inert = true;
    closeRef.current?.focus();

    function focusableElements() {
      return Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]",
        ) ?? [],
      ).filter(
        (element) =>
          element.tabIndex >= 0 &&
          element.getClientRects().length > 0 &&
          !element.closest("[inert]"),
      );
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusableElements();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const current = document.activeElement;
      if (
        event.shiftKey &&
        (current === first || current === dialog || !dialog?.contains(current))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (current === last || !dialog?.contains(current))
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    function keepFocusInside(event: FocusEvent) {
      if (event.target instanceof Node && !dialog?.contains(event.target))
        closeRef.current?.focus();
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", keepFocusInside);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      if (background) background.inert = previousInert;
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    triggerRef.current = event.currentTarget;
    setMenuOpen(true);
  }

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await postJson("/api/auth/logout", {});
    } catch {}
    router.push("/");
    router.refresh();
  }

  const initials = (user.name.trim() || user.email)
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const secondaryActive = !PRIMARY_NAV.some((item) => active(pathname, item));

  return (
    <div className="app-shell min-h-screen bg-paper font-sans">
      <div ref={backgroundRef}>
        <a
          href="#fitly-main"
          className={cn(
            "fixed left-4 top-3 z-[70] -translate-y-24 bg-[#f5f3ef] px-4 py-3 text-sm font-medium text-[#111110] focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5f3ef]",
          )}
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-30 border-b border-[#6f8792]/40 bg-[#182329] text-[#f2f1eb]">
          <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center gap-5 px-4 sm:px-7 lg:gap-7 lg:px-10 xl:px-12">
            <Link
              href="/dashboard"
              aria-label="FITLY home"
              className={cn("flex min-h-11 shrink-0 items-center", FOCUS)}
            >
              <BrandLogo className="h-auto w-[148px] sm:w-[156px]" />
            </Link>
            <nav
              aria-label="Main navigation"
              className="hidden h-[76px] items-stretch gap-1 lg:flex"
            >
              {PRIMARY_NAV.map((item) => {
                const on = active(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center border-b-2 px-4 text-[14px] font-medium transition-colors",
                      on
                        ? "border-[#f5f3ef] text-[#f5f3ef]"
                        : "border-transparent text-[#aaa9a4] hover:text-[#f5f3ef]",
                      FOCUS,
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link
                href="/wardrobe/new"
                aria-label="Add clothing"
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-white/25 px-3 text-[13px] font-medium transition-colors hover:border-white/60 hover:bg-white/5 sm:px-4",
                  FOCUS,
                )}
              >
                <Plus
                  className="h-4 w-4"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Add clothing</span>
              </Link>
              <Link
                href="/profile"
                aria-label={`Profile: ${user.name || user.email}`}
                aria-current={pathname === "/profile" ? "page" : undefined}
                className={cn(
                  "hidden min-h-11 items-center gap-2.5 px-1 lg:flex",
                  FOCUS,
                )}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/25 text-[12px] font-medium"
                  aria-hidden="true"
                >
                  {initials || "F"}
                </span>
                <span className="hidden max-w-[120px] truncate text-[13px] text-[#c5c4be] 2xl:inline">
                  {user.name || "Profile"}
                </span>
              </Link>
              <button
                type="button"
                onClick={openMenu}
                aria-label="Open navigation menu"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? "fitly-navigation" : undefined}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-2 text-[13px] text-[#c5c4be] transition-colors hover:text-white",
                  FOCUS,
                )}
              >
                <Menu
                  className="h-5 w-5"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                <span className="hidden xl:inline">More</span>
              </button>
            </div>
          </div>
          <nav
            aria-label="More wardrobe tools"
            className="hidden border-t border-white/10 lg:block"
          >
            <div className="mx-auto flex min-h-11 max-w-[1600px] items-center gap-6 border-t border-white/10 px-10 xl:px-12">
              {SECONDARY_NAV.map((item) => {
                const on = active(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center text-[13px] transition-colors",
                      on
                        ? "text-[#f5f3ef] underline decoration-white/60 underline-offset-[6px]"
                        : "text-[#aaa9a4] hover:text-[#f5f3ef]",
                      FOCUS,
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/settings"
                aria-current={pathname === "/settings" ? "page" : undefined}
                className={cn(
                  "ml-auto inline-flex min-h-11 items-center text-[13px] transition-colors",
                  pathname === "/settings"
                    ? "text-[#f5f3ef]"
                    : "text-[#aaa9a4] hover:text-[#f5f3ef]",
                  FOCUS,
                )}
              >
                Settings
              </Link>
            </div>
          </nav>
        </header>
        <main
          id="fitly-main"
          tabIndex={-1}
          className="min-w-0 bg-paper outline-none"
        >
          <div className="hidden h-16 items-center justify-between border-b border-line bg-[#0e1113] px-8 text-[#c7c5be] lg:flex xl:px-10">
            <nav aria-label="Workspace sections" className="flex h-full items-stretch gap-7">
              {PRIMARY_NAV.map((item) => {
                const on = active(pathname, item);
                return (
                  <Link
                    key={`top-${item.href}`}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center border-b-2 px-0 text-[12px] font-medium transition-colors",
                      on
                        ? "border-accent text-[#f1efe9]"
                        : "border-transparent text-[#8b8e8a] hover:text-[#f1efe9]",
                      FOCUS,
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/community"
                className={cn(
                  "inline-flex items-center border-b-2 border-transparent px-0 text-[12px] font-medium text-[#8b8e8a] transition-colors hover:text-[#f1efe9]",
                  FOCUS,
                )}
              >
                Community
              </Link>
            </nav>
            <div className="flex items-center gap-4 text-[#9da19d]">
              <button type="button" aria-label="Search wardrobe" className={cn("inline-flex h-9 w-9 items-center justify-center hover:text-white", FOCUS)}>
                <Search className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <button type="button" aria-label="Notifications" className={cn("inline-flex h-9 w-9 items-center justify-center hover:text-white", FOCUS)}>
                <Bell className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <Link href="/profile" aria-label="Open profile" className={cn("flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-[11px] text-[#f1efe9]", FOCUS)}>
                {initials || "F"}
              </Link>
            </div>
          </div>
          <div
            className="mx-auto max-w-[1600px] px-4 pb-[calc(100px+env(safe-area-inset-bottom))] pt-7 sm:px-7 sm:pt-9 lg:px-10 lg:pb-16 xl:px-12"
          >
            {children}
          </div>
        </main>
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-[#111110] px-2 pt-1 text-[#f5f3ef] lg:hidden"
          style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
          aria-label="Quick navigation"
        >
          <div className="mx-auto flex max-w-lg items-stretch">
            {PRIMARY_NAV.map((item) => {
              const on = active(pathname, item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex min-h-[56px] min-w-11 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    on
                      ? "text-[#f5f3ef]"
                      : "text-[#aaa9a4] hover:text-[#f5f3ef]",
                    FOCUS,
                  )}
                >
                  <Icon
                    className="h-[19px] w-[19px]"
                    strokeWidth={on ? 2 : 1.6}
                    aria-hidden="true"
                  />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={openMenu}
              aria-label="More navigation"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? "fitly-navigation" : undefined}
              className={cn(
                "flex min-h-[56px] min-w-11 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                secondaryActive ? "text-[#f5f3ef]" : "text-[#aaa9a4]",
                FOCUS,
              )}
            >
              <Menu
                className="h-[19px] w-[19px]"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              More
            </button>
          </div>
        </nav>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/70"
            aria-label="Close navigation"
          />
          <section
            ref={dialogRef}
            id="fitly-navigation"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fitly-navigation-title"
            tabIndex={-1}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain border border-white/20 bg-[#171716] px-5 pt-4 text-[#f5f3ef] outline-none sm:px-7"
            style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <h2
                id="fitly-navigation-title"
                className="text-[20px] font-semibold tracking-tight"
              >
                Navigation
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center justify-center text-[#c5c4be] hover:text-white",
                  FOCUS,
                )}
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
            {NAV_GROUPS.map((group, index) => (
              <nav
                key={group.title}
                aria-labelledby={`fitly-nav-group-${index}`}
                className="border-t border-white/15 py-4"
              >
                <h3
                  id={`fitly-nav-group-${index}`}
                  className="mb-2 text-[12px] font-medium text-[#aaa9a4]"
                >
                  {group.title}
                </h3>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 sm:gap-x-6">
                  {group.items.map((item) => {
                    const on = active(pathname, item);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "flex min-h-11 items-center gap-2.5 border-l-2 px-3 py-2 text-[14px] transition-colors",
                          on
                            ? "border-[#f5f3ef] bg-white/[.06] text-[#f5f3ef]"
                            : "border-transparent text-[#c5c4be] hover:bg-white/[.04] hover:text-white",
                          FOCUS,
                        )}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </nav>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">
                  {user.name || "Your profile"}
                </p>
                <p className="mt-1 truncate text-[13px] text-[#aaa9a4]">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                disabled={loggingOut}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 px-3 text-[13px] text-[#c5c4be] transition-colors hover:text-white disabled:cursor-wait disabled:opacity-50",
                  FOCUS,
                )}
                aria-busy={loggingOut}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {loggingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
