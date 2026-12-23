"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, CalendarDays, Camera, CloudSun, LocateFixed, Plus, RefreshCw, Shirt, Sparkles } from "lucide-react";
import { OutfitBoard } from "@/components/OutfitBoard";
import { OutfitCard } from "@/components/OutfitCard";
import { InsightsPanel } from "@/components/InsightsPanel";
import { Button, EmptyState, Notice, ScoreDial, SectionLabel, Stat, buttonClass } from "@/components/ui";
import { FadeIn, ScrollReveal } from "@/components/motion";
import { ScoreBars } from "@/components/ScorePanel";
import type { WardrobeInsights } from "@/lib/insights";
import { api, cn, formatDate, patchJson, postJson } from "@/lib/client";
import type { Outfit, WeatherInfo } from "@/lib/types";

type DailyState = { outfit: Outfit | null; weather: WeatherInfo | null; season: string; error?: string };

export function DashboardClient({
  userName,
  initialDaily,
  insights,
  recentSaved,
  savedCount,
  aiConfigured,
}: {
  userName: string;
  initialDaily: DailyState;
  insights: WardrobeInsights;
  recentSaved: Outfit[];
  savedCount: number;
  aiConfigured: boolean;
}) {
  const router = useRouter();
  const [outfit, setOutfit] = useState<Outfit | null>(initialDaily.outfit);
  const [weather, setWeather] = useState<WeatherInfo | null>(initialDaily.weather);
  const [dailyError, setDailyError] = useState<string>(initialDaily.error ?? "");
  const [saved, setSaved] = useState<boolean>(initialDaily.outfit?.saved ?? false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error" | "warn"; text: string } | null>(null);

  const firstName = userName.split(/\s+/)[0] || "there";
  const today = formatDate(new Date().toLocaleDateString("en-CA"), { weekday: "long", day: "numeric", month: "long" });

  async function refreshDaily() {
    setBusy("refresh");
    setMessage(null);
    setDailyError("");
    try {
      const data = await api<DailyState>("/api/daily?refresh=1");
      setOutfit(data.outfit);
      setWeather(data.weather);
      setSaved(data.outfit?.saved ?? false);
      setDailyError(data.error ?? "");
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not build another outfit." });
    } finally {
      setBusy(null);
    }
  }

  async function wearToday() {
    if (!outfit) return;
    setBusy("wear");
    setMessage(null);
    try {
      const res = await postJson<{ wornOn: string }>(`/api/outfits/${outfit.id}`, {});
      setMessage({ tone: "success", text: `Logged as worn on ${res.wornOn}. Wear counts are updated.` });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not log this outfit." });
    } finally {
      setBusy(null);
    }
  }

  async function toggleSaved() {
    if (!outfit) return;
    setBusy("save");
    setMessage(null);
    try {
      const res = await patchJson<{ outfit: Outfit }>(`/api/outfits/${outfit.id}`, { saved: !saved });
      setSaved(res.outfit.saved);
      setMessage({ tone: "success", text: res.outfit.saved ? "Saved to your outfits." : "Removed from saved outfits." });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not update saved state." });
    } finally {
      setBusy(null);
    }
  }

  async function locate() {
    if (!("geolocation" in navigator)) {
      setMessage({ tone: "warn", text: "This browser does not share location. Add your city in Settings instead." });
      return;
    }
    setBusy("locate");
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await api<{ weather: WeatherInfo }>(`/api/weather?lat=${pos.coords.latitude.toFixed(3)}&lon=${pos.coords.longitude.toFixed(3)}`);
          setWeather(data.weather);
        } catch (e) {
          setMessage({ tone: "warn", text: e instanceof Error ? e.message : "Weather is not available right now." });
        } finally {
          setBusy(null);
        }
      },
      () => {
        setMessage({ tone: "warn", text: "Location permission was not granted. Add your city in Settings instead." });
        setBusy(null);
      },
      { timeout: 8000 },
    );
  }

  const strongest = outfit ? [...outfit.breakdown.parts].sort((a, b) => b.score - a.score).slice(0, 2) : [];
  const weakest = outfit ? [...outfit.breakdown.parts].sort((a, b) => a.score - b.score)[0] : null;

  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-5 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <SectionLabel>{today}</SectionLabel>
          <h1 className="mt-3 font-display text-[2.5rem] leading-[1.0] tracking-[-0.01em] md:text-[3.2rem]">
            Good to see you, {firstName}.
            <br />
            <span className="italic text-muted">Here is today&apos;s look.</span>
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            {outfit ? outfit.description : "Your daily outfit is built from your own wardrobe, your profile and today's weather."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/stylist" className={buttonClass("secondary", "md")}>
            <Sparkles className="h-4 w-4" /> Ask the stylist
          </Link>
          <Link href="/outfits/generate" className={buttonClass("primary", "md")}>
            Generate an outfit
          </Link>
        </div>
      </header>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      {outfit ? (
        <section className="grid gap-8 lg:grid-cols-[0.92fr_1.08fr]">
          <FadeIn className="card-hover shadow-soft rounded-[26px] border border-white/70 bg-card p-5 md:p-6">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <div>
                <SectionLabel>Daily recommendation</SectionLabel>
                <h2 className="mt-1 font-display text-[1.7rem] leading-none">Mode A · your real clothes</h2>
              </div>
              <span className="text-[11px] text-muted">{outfit.items.length} pieces</span>
            </div>
            <OutfitBoard items={outfit.items} />
            <p className="mt-5 border-t border-line-soft pt-3 text-[11.5px] leading-relaxed text-muted">
              Your photos stay unchanged. Nothing was generated or replaced.
            </p>
          </FadeIn>

          <FadeIn delay={0.1} className="card-hover shadow-soft flex flex-col rounded-[26px] border border-white/70 bg-card p-6 md:p-7">
            <div className="flex items-start justify-between gap-5">
              <div className="min-w-0">
                <SectionLabel>Why it works today</SectionLabel>
                <h2 className="mt-1.5 font-display text-[2.2rem] leading-[1.02]">{outfit.name}</h2>
              </div>
              <div className="text-center">
                <ScoreDial score={outfit.score} size={64} />
                <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted">Score</p>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-[13px] leading-relaxed">
              {strongest.map((p) => (
                <li key={p.key} className="flex items-start gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ink" />
                  <span>
                    <span className="font-medium">{p.label}:</span> <span className="text-muted">{p.explanation}</span>
                  </span>
                </li>
              ))}
              {weakest && weakest.score < 0.55 ? (
                <li className="flex items-start gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ink" />
                  <span>
                    <span className="font-medium">Watch:</span> <span className="text-muted">{weakest.explanation}</span>
                  </span>
                </li>
              ) : null}
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] border border-white/60 bg-paper/50 px-4 py-3 text-[12.5px] text-muted">
              {weather ? (
                <>
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <CloudSun className="h-4 w-4" /> {Math.round(weather.temperature)}°C · {weather.condition}
                    {weather.isRain ? " · rain" : ""}
                  </span>
                  <span>{weather.location}</span>
                </>
              ) : (
                <span>Season estimate used for {initialDaily.season}. Weather is unavailable right now.</span>
              )}
              <button type="button" onClick={locate} disabled={busy === "locate"} className="ml-auto inline-flex items-center gap-1 font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink disabled:opacity-50">
                <LocateFixed className="h-3.5 w-3.5" /> {weather ? "Use my location" : "Locate me"}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button onClick={wearToday} loading={busy === "wear"}>
                Wear today
              </Button>
              <Button variant="secondary" onClick={refreshDaily} loading={busy === "refresh"}>
                <RefreshCw className="h-3.5 w-3.5" /> Another idea
              </Button>
              <Button variant="secondary" onClick={toggleSaved} loading={busy === "save"}>
                {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                {saved ? "Saved" : "Save"}
              </Button>
              <Link href={`/outfits/${outfit.id}`} className="inline-flex items-center gap-1 text-[12.5px] font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                Full breakdown <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted">
              {aiConfigured ? "Clothing AI is connected to Gemini." : "AI recognition is in local mode (no Gemini key); outfit scoring is rule-based and fully real."} Daily picks avoid looks suggested or worn in the last week.
            </p>
            <div className="mt-5 border-t border-line-soft pt-4">
              <ScoreBars breakdown={outfit.breakdown} />
            </div>
          </FadeIn>
        </section>
      ) : (
        <section className="grid gap-6 lg:grid-cols-2">
          <EmptyState
            title={insights.total === 0 ? "Start with three photos" : "We need a few more pieces"}
            action={
              <Link href="/wardrobe/new" className={buttonClass("primary", "md")}>
                <Plus className="h-4 w-4" /> Add clothing
              </Link>
            }
          >
            {dailyError || "Upload a top, a bottom and shoes — FiTLY builds a daily outfit as soon as those roles exist."}
          </EmptyState>
          <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-6">
            <SectionLabel>Setup checklist</SectionLabel>
            <ol className="mt-4 space-y-3 text-[13.5px]">
              {[
                { done: insights.total > 0, label: "Upload your first clothes", href: "/wardrobe/new" },
                { done: insights.total > 0 && insights.byCategory.some((c) => ["tshirt", "shirt", "hoodie", "sweater"].includes(c.category)), label: "Add at least one top", href: "/wardrobe/new" },
                { done: insights.total > 0 && insights.byCategory.some((c) => ["pants", "jeans", "shorts"].includes(c.category)), label: "Add at least one bottom", href: "/wardrobe/new" },
                { done: insights.total > 0 && insights.byCategory.some((c) => ["shoes", "sneakers", "boots"].includes(c.category)), label: "Add at least one pair of shoes", href: "/wardrobe/new" },
                { done: false, label: "Set your city for live weather", href: "/settings" },
              ].map((step) => (
                <li key={step.label} className="flex items-center gap-3">
                  <span className={cn("inline-block h-2 w-2 rounded-full", step.done ? "bg-ink" : "bg-ink")} />
                  <Link href={step.href} className="hover:underline">{step.label}</Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* Stats + shortcuts */}
      <ScrollReveal>
      <section>
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
          <Stat label="Pieces" value={insights.total} hint="in your wardrobe" />
          <Stat label="Wears logged" value={insights.totalWears} hint={`${insights.wearCoverage}% of pieces worn`} />
          <Stat label="Never worn" value={insights.neverWorn} hint="ready to be styled" />
          <Stat label="Saved looks" value={savedCount} hint="in your collections" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[26px] border border-white/70 bg-line sm:grid-cols-3 lg:grid-cols-5">
          {[
            { href: "/wardrobe/new", label: "Add clothing", icon: Plus },
            { href: "/wardrobe", label: "My Wardrobe", icon: Shirt },
            { href: "/calendar", label: "Plan the week", icon: CalendarDays },
            { href: "/tryon", label: "Virtual try-on", icon: Camera },
            { href: "/history", label: "Outfit history", icon: RefreshCw },
          ].map((s) => (
            <Link key={s.href} href={s.href} className="group flex items-center justify-between gap-2 bg-card px-4 py-4 text-[13px] font-medium transition-colors hover:bg-paper-2">
              <span className="inline-flex items-center gap-2.5">
                <s.icon className="h-4 w-4 text-danger" strokeWidth={1.7} />
                {s.label}
              </span>
              <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          ))}
        </div>
      </section>
      </ScrollReveal>

      {recentSaved.length > 0 ? (
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <SectionLabel>Back in your saved looks</SectionLabel>
              <h2 className="mt-1.5 font-display text-[2rem] leading-none">Wear it again</h2>
            </div>
            <Link href="/saved" className="text-[12.5px] font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
              All saved outfits →
            </Link>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {recentSaved.map((o, i) => (
              <FadeIn key={o.id} delay={i * 0.08}>
                <OutfitCard outfit={o} />
              </FadeIn>
            ))}
          </div>
        </section>
      ) : null}

      <InsightsPanel insights={insights} />
    </div>
  );
}
