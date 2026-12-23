"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bookmark,
  CalendarDays,
  Camera,
  History as HistoryIcon,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Settings as SettingsIcon,
  Shirt,
  Sparkles,
  UserRound,
  Users,
  Wand2,
  X,
} from "lucide-react";
import type { User } from "@/lib/types";
import { postJson } from "@/lib/client";
import { buttonClass, cn } from "@/components/ui";

type NavItem = { href: string; label: string; icon: typeof Shirt; match?: (p: string) => boolean };

const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: LayoutGrid },
  {
    href: "/wardrobe",
    label: "Wardrobe",
    icon: Shirt,
    match: (p) => p === "/wardrobe" || (p.startsWith("/wardrobe/") && p !== "/wardrobe/new"),
  },
  { href: "/stylist", label: "Stylist", icon: Sparkles },
  { href: "/outfits/generate", label: "Generator", icon: Wand2, match: (p) => p.startsWith("/outfits") },
  { href: "/community", label: "Community", icon: Users },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
];

const ALL_LINKS: { title: string; items: NavItem[] }[] = [
  {
    title: "Style",
    items: [
      { href: "/dashboard", label: "Today", icon: LayoutGrid },
      { href: "/stylist", label: "AI Stylist", icon: Sparkles },
      { href: "/outfits/generate", label: "Outfit Generator", icon: Wand2 },
      { href: "/community", label: "Style Wall", icon: Users },
      { href: "/tryon", label: "Virtual Try-On", icon: Camera },
    ],
  },
  {
    title: "Wardrobe",
    items: [
      {
        href: "/wardrobe",
        label: "My Wardrobe",
        icon: Shirt,
        match: (p) => p === "/wardrobe" || (p.startsWith("/wardrobe/") && p !== "/wardrobe/new"),
      },
      { href: "/wardrobe/new", label: "Add Clothing", icon: Plus, match: (p) => p === "/wardrobe/new" },
      { href: "/saved", label: "Saved Outfits", icon: Bookmark },
      { href: "/history", label: "Outfit History", icon: HistoryIcon },
      { href: "/calendar", label: "Outfit Calendar", icon: CalendarDays },
    ],
  },
  {
    title: "You",
    items: [
      { href: "/profile", label: "Fashion Profile", icon: UserRound },
      { href: "/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match) return item.match(pathname);
  return pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
}

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setSheetOpen(false);
  }, [pathname]);

  const initials = (user.name || user.email)
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function logout() {
    setLoggingOut(true);
    try {
      await postJson("/api/auth/logout", {});
    } catch {
      // The session cookie is cleared by the server; continue to the landing page.
    }
    router.push("/");
    router.refresh();
  }

  const bottomTabs: NavItem[] = MAIN_NAV.filter((item) => ["/dashboard", "/wardrobe", "/stylist", "/community"].includes(item.href));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/70 bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex shrink-0 items-center" aria-label="FiTLY home">
            <span className="font-display text-[28px] leading-none tracking-[-0.01em] text-ink">FiTLY</span>
          </Link>

          <nav className="hidden items-center gap-0.5 rounded-full border border-white/80 bg-card/70 p-1 shadow-[0_10px_26px_-18px_rgba(29,29,43,0.4)] backdrop-blur lg:flex" aria-label="Main">
            {MAIN_NAV.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors",
                    active ? "bg-ink text-white shadow-[0_8px_18px_-10px_rgba(29,29,43,0.6)]" : "text-ink/60 hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/wardrobe/new" className={buttonClass("primary", "sm", "hidden sm:inline-flex")}>
              <Plus className="h-3.5 w-3.5" />
              Add clothing
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white bg-card text-[12px] font-bold text-ink shadow-[0_8px_18px_-12px_rgba(29,29,43,0.4)] transition-colors hover:border-accent/40"
              aria-label="Account menu"
              aria-expanded={menuOpen}
            >
              {initials || "F"}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <>
            <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close account menu" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-3 top-[60px] z-50 w-[270px] overflow-hidden rounded-[24px] border border-white bg-card p-2 shadow-[0_26px_60px_-24px_rgba(29,29,43,0.45)] sm:right-6">
              <div className="border-b border-line-soft px-3.5 pb-3 pt-2.5">
                <p className="truncate text-sm font-semibold">{user.name || "You"}</p>
                <p className="truncate text-[12px] text-muted">{user.email}</p>
              </div>
              <div className="py-1.5">
                {[
                  { href: "/wardrobe/new", label: "Add clothing", icon: Plus },
                  { href: "/community", label: "Style Wall", icon: Users },
                  { href: "/tryon", label: "Virtual try-on", icon: Camera },
                  { href: "/history", label: "Outfit history", icon: HistoryIcon },
                  { href: "/profile", label: "Fashion profile", icon: UserRound },
                  { href: "/settings", label: "Settings", icon: SettingsIcon },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[13px] font-medium text-ink/75 transition-colors hover:bg-paper hover:text-ink"
                  >
                    <item.icon className="h-4 w-4" strokeWidth={1.8} />
                    {item.label}
                  </Link>
                ))}
              </div>
              <button
                type="button"
                onClick={logout}
                disabled={loggingOut}
                className="flex w-full items-center gap-2.5 rounded-full px-3.5 py-2 text-left text-[13px] font-semibold text-danger transition-colors hover:bg-danger/5 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.8} />
                {loggingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </>
        ) : null}
      </header>

      <main>
        <div className="mx-auto max-w-[1240px] px-4 pb-32 pt-7 sm:px-6 md:pt-10 lg:px-8 lg:pb-20">{children}</div>
      </main>

      {/* Floating mobile dock */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 lg:hidden" aria-label="Main">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/80 bg-card/90 p-1.5 shadow-[0_18px_44px_-16px_rgba(29,29,43,0.45)] backdrop-blur-xl">
          {bottomTabs.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={cn(
                  "inline-flex h-11 items-center justify-center rounded-full text-[12.5px] font-semibold transition-colors",
                  active ? "gap-1.5 bg-ink px-4 text-white" : "w-11 text-ink/55 hover:bg-paper hover:text-ink",
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.1 : 1.8} />
                {active ? item.label : null}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink/55 transition-colors hover:bg-paper hover:text-ink"
            aria-label="Open all pages"
          >
            <Menu className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>
        </div>
      </nav>

      {sheetOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" aria-label="Close menu" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-[32px] border-t border-white bg-card px-5 pb-8 pt-5 shadow-[0_-20px_60px_-20px_rgba(29,29,43,0.4)]">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-[26px] leading-none">FiTLY</span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 bg-card"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Link href="/wardrobe/new" className={buttonClass("primary", "md", "w-full")}>
              <Plus className="h-4 w-4" />
              Add clothing
            </Link>
            {ALL_LINKS.map((group) => (
              <div key={group.title} className="mt-5">
                <p className="mb-2 px-1 text-[11.5px] font-semibold text-muted">{group.title}</p>
                <ul className="grid grid-cols-2 gap-1.5">
                  {group.items.map((item) => {
                    const active = isActive(pathname, item);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setSheetOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13px] font-medium",
                            active ? "bg-ink text-white" : "bg-paper text-ink",
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-danger/30 px-4 py-2.5 text-[13px] font-semibold text-danger disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
