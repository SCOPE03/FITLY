"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Archive, Bookmark, CalendarDays, Camera, ChevronRight, CircleUserRound, History, LogOut, Menu, Plus, Settings, Shirt, Sparkles, Users, Wand2, X } from "lucide-react";
import type { User } from "@/lib/types";
import { postJson } from "@/lib/client";
import { buttonClass, cn } from "@/components/ui";

type NavItem = { href: string; label: string; icon: typeof Shirt; match?: (p: string) => boolean };

const NAV: { title: string; items: NavItem[] }[] = [
  { title: "The edit", items: [
    { href: "/dashboard", label: "Today", icon: Archive },
    { href: "/stylist", label: "AI Stylist", icon: Sparkles },
    { href: "/outfits/generate", label: "Outfit Studio", icon: Wand2, match: (p) => p.startsWith("/outfits") },
    { href: "/tryon", label: "Preview", icon: Camera },
  ] },
  { title: "Your archive", items: [
    { href: "/wardrobe", label: "My Wardrobe", icon: Shirt, match: (p) => p === "/wardrobe" || (p.startsWith("/wardrobe/") && p !== "/wardrobe/new") },
    { href: "/wardrobe/new", label: "Add Clothing", icon: Plus, match: (p) => p === "/wardrobe/new" },
    { href: "/saved", label: "Saved Looks", icon: Bookmark },
    { href: "/history", label: "History", icon: History },
    { href: "/calendar", label: "Calendar", icon: CalendarDays },
  ] },
  { title: "Outside", items: [
    { href: "/community", label: "Style Wall", icon: Users },
    { href: "/profile", label: "Profile", icon: CircleUserRound },
    { href: "/settings", label: "Settings", icon: Settings },
  ] },
];

function active(pathname: string, item: NavItem) {
  return item.match ? item.match(pathname) : pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
}

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  const initials = (user.name || user.email).split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  async function logout() {
    setLoggingOut(true);
    try { await postJson("/api/auth/logout", {}); } catch {}
    router.push("/"); router.refresh();
  }
  const mobileNav = NAV.flatMap((g) => g.items).filter((i) => ["/dashboard", "/wardrobe", "/stylist", "/community"].includes(i.href));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[242px_1fr]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[242px] border-r border-line bg-ink text-paper lg:flex lg:flex-col">
        <div className="flex h-full flex-col px-5 py-7">
          <Link href="/dashboard" className="flex items-end justify-between border-b border-white/15 pb-7" aria-label="FiTLY home">
            <span className="font-display text-[34px] leading-none tracking-[-.03em]">FiTLY</span>
            <span className="font-mono text-[9px] uppercase tracking-[.25em] text-paper/45">01 / 26</span>
          </Link>
          <div className="mt-9 flex-1 space-y-8 overflow-y-auto">
            {NAV.map((group) => <div key={group.title}>
              <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[.2em] text-paper/40">{group.title}</p>
              <nav className="space-y-0.5" aria-label={group.title}>
                {group.items.map((item) => { const on = active(pathname, item); const Icon = item.icon; return <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={cn("group flex items-center gap-3 border-l px-3 py-2.5 text-[12.5px] transition-colors", on ? "border-accent bg-white/[.08] text-white" : "border-transparent text-paper/58 hover:border-paper/30 hover:text-paper")}><Icon className={cn("h-4 w-4", on ? "text-accent" : "text-paper/45")} strokeWidth={1.7} /><span className="flex-1">{item.label}</span>{on ? <ChevronRight className="h-3 w-3 text-paper/35" /> : null}</Link>; })}
              </nav>
            </div>)}
          </div>
          <div className="border-t border-white/15 pt-5">
            <div className="flex items-center gap-3 px-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 font-mono text-[11px] text-paper">{initials || "F"}</span>
              <div className="min-w-0"><p className="truncate text-[12px] font-semibold">{user.name || "Your profile"}</p><p className="truncate text-[10px] text-paper/45">{user.email}</p></div>
              <button type="button" onClick={logout} disabled={loggingOut} className="ml-auto text-paper/45 transition-colors hover:text-accent disabled:opacity-50" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 lg:col-start-2">
        <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-xl lg:hidden">
          <div className="flex h-[66px] items-center justify-between px-4 sm:px-6"><Link href="/dashboard" className="font-display text-[30px] leading-none">FiTLY</Link><div className="flex items-center gap-2"><Link href="/wardrobe/new" className={buttonClass("primary", "sm", "h-9 px-3 text-[11px]")}><Plus className="h-3.5 w-3.5" /> Add</Link><button type="button" onClick={() => setMenuOpen(true)} className="inline-flex h-9 w-9 items-center justify-center border border-ink/20 bg-card" aria-label="Open navigation"><Menu className="h-4 w-4" /></button></div></div>
        </header>
        <main><div className="mx-auto max-w-[1380px] px-4 pb-28 pt-7 sm:px-7 md:pt-10 lg:px-12 lg:pb-16">{children}</div></main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-center border-t border-line bg-paper/95 px-2 py-2 backdrop-blur lg:hidden" aria-label="Quick navigation"><div className="flex w-full max-w-md items-center justify-around">{mobileNav.map((item) => { const on = active(pathname, item); const Icon = item.icon; return <Link key={item.href} href={item.href} className={cn("flex min-w-[62px] flex-col items-center gap-1 py-1 text-[9px] uppercase tracking-[.08em]", on ? "text-accent" : "text-muted")}><Icon className="h-[18px] w-[18px]" strokeWidth={on ? 2 : 1.6} />{item.label}</Link>; })}<button type="button" onClick={() => setMenuOpen(true)} className="flex min-w-[62px] flex-col items-center gap-1 py-1 text-[9px] uppercase tracking-[.08em] text-muted"><Menu className="h-[18px] w-[18px]" />More</button></div></nav>

      {menuOpen ? <div className="fixed inset-0 z-50 lg:hidden"><button type="button" className="absolute inset-0 bg-ink/50" aria-label="Close navigation" onClick={() => setMenuOpen(false)} /><div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto border-t border-line bg-card px-5 pb-8 pt-5 shadow-[0_-25px_70px_-30px_rgba(24,23,22,.6)]"><div className="mb-6 flex items-center justify-between"><span className="font-display text-[29px]">FiTLY</span><button type="button" onClick={() => setMenuOpen(false)} className="inline-flex h-9 w-9 items-center justify-center border border-ink/20" aria-label="Close navigation"><X className="h-4 w-4" /></button></div>{NAV.map((group) => <div key={group.title} className="mb-6"><p className="mb-2 text-[9px] font-semibold uppercase tracking-[.2em] text-muted">{group.title}</p><div className="grid grid-cols-2 gap-px border border-line bg-line">{group.items.map((item) => { const on = active(pathname, item); const Icon = item.icon; return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={cn("flex items-center gap-2 bg-card px-3 py-3 text-[12px]", on ? "text-accent" : "text-ink")}><Icon className="h-4 w-4" strokeWidth={1.7} />{item.label}</Link>; })}</div></div>)}<button type="button" onClick={logout} disabled={loggingOut} className="flex w-full items-center justify-center gap-2 border border-accent/30 px-4 py-3 text-[12px] font-semibold uppercase tracking-[.12em] text-accent disabled:opacity-50"><LogOut className="h-4 w-4" />{loggingOut ? "Signing out" : "Sign out"}</button></div></div> : null}
    </div>
  );
}
