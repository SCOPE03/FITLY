"use client";
/* eslint-disable @next/next/no-img-element -- Private wardrobe endpoints serve the user's original photos with session authentication. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  CloudSun,
  LocateFixed,
  Plus,
  RefreshCw,
} from "lucide-react";
import { OutfitCanvas } from "@/components/OutfitCanvas";
import { ScoreBars } from "@/components/ScorePanel";
import type { WardrobeInsights } from "@/lib/insights";
import {
  api,
  formatDate,
  itemImageUrl,
  patchJson,
  postJson,
} from "@/lib/client";
import { categoryLabel } from "@/lib/catalog";
import type { Outfit, WeatherInfo } from "@/lib/types";

type DailyState = {
  outfit: Outfit | null;
  weather: WeatherInfo | null;
  season: string;
  error?: string;
};
const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#191919] disabled:cursor-not-allowed disabled:opacity-40";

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
  const [weather, setWeather] = useState<WeatherInfo | null>(
    initialDaily.weather,
  );
  const [season, setSeason] = useState(initialDaily.season);
  const [dailyError, setDailyError] = useState(initialDaily.error ?? "");
  const [saved, setSaved] = useState(initialDaily.outfit?.saved ?? false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    tone: "success" | "error" | "warn";
    text: string;
  } | null>(null);
  const [recentStates, setRecentStates] = useState<Record<string, boolean>>({});
  const today = formatDate(new Date().toLocaleDateString("en-CA"), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  async function refreshDaily() {
    if (busy) return;
    setBusy("refresh");
    setMessage(null);
    setDailyError("");
    try {
      const data = await api<DailyState>("/api/daily?refresh=1");
      setOutfit(data.outfit);
      setWeather(data.weather);
      setSeason(data.season);
      setSaved(data.outfit?.saved ?? false);
      setDailyError(data.error ?? "");
    } catch (e) {
      setMessage({
        tone: "error",
        text:
          e instanceof Error ? e.message : "Could not build another outfit.",
      });
    } finally {
      setBusy(null);
    }
  }
  async function wearToday() {
    if (!outfit || busy) return;
    setBusy("wear");
    setMessage(null);
    try {
      const res = await postJson<{ wornOn: string }>(
        `/api/outfits/${outfit.id}`,
        {},
      );
      setMessage({
        tone: "success",
        text: `Worn on ${res.wornOn}. Added to your history.`,
      });
      router.refresh();
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? e.message : "Could not log this outfit.",
      });
    } finally {
      setBusy(null);
    }
  }
  async function toggleSaved() {
    if (!outfit || busy) return;
    setBusy("save");
    setMessage(null);
    try {
      const res = await patchJson<{ outfit: Outfit }>(
        `/api/outfits/${outfit.id}`,
        { saved: !saved },
      );
      setSaved(res.outfit.saved);
      setOutfit(res.outfit);
      setRecentStates((previous) => ({
        ...previous,
        [outfit.id]: res.outfit.saved,
      }));
      setMessage({
        tone: "success",
        text: res.outfit.saved
          ? "Saved to your looks."
          : "Removed from saved looks.",
      });
      router.refresh();
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? e.message : "Could not update saved state.",
      });
    } finally {
      setBusy(null);
    }
  }
  async function toggleRecentSaved(look: Outfit) {
    if (busy) return;
    setBusy(`recent:${look.id}`);
    setMessage(null);
    try {
      const res = await patchJson<{ outfit: Outfit }>(
        `/api/outfits/${look.id}`,
        { saved: !(recentStates[look.id] ?? look.saved) },
      );
      setRecentStates((previous) => ({
        ...previous,
        [look.id]: res.outfit.saved,
      }));
      if (outfit?.id === look.id) {
        setSaved(res.outfit.saved);
        setOutfit(res.outfit);
      }
      setMessage({
        tone: "success",
        text: res.outfit.saved
          ? "Saved to your looks."
          : "Removed from saved looks.",
      });
      router.refresh();
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? e.message : "Could not update this look.",
      });
    } finally {
      setBusy(null);
    }
  }
  async function locate() {
    if (busy) return;
    if (!("geolocation" in navigator)) {
      setMessage({
        tone: "warn",
        text: "Add your city in Settings to get weather.",
      });
      return;
    }
    setBusy("locate");
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await api<{ weather: WeatherInfo }>(
            `/api/weather?lat=${pos.coords.latitude.toFixed(3)}&lon=${pos.coords.longitude.toFixed(3)}`,
          );
          setWeather(data.weather);
        } catch (e) {
          setMessage({
            tone: "warn",
            text: e instanceof Error ? e.message : "Weather is unavailable.",
          });
        } finally {
          setBusy(null);
        }
      },
      () => {
        setMessage({
          tone: "warn",
          text: "Location was not shared. You can set your city in Settings.",
        });
        setBusy(null);
      },
      { timeout: 8000 },
    );
  }
  const strongest = outfit
    ? [...outfit.breakdown.parts].sort((a, b) => b.score - a.score).slice(0, 2)
    : [];
  const weakest = outfit
    ? [...outfit.breakdown.parts].sort((a, b) => a.score - b.score)[0]
    : null;

  return (
    <div className="look-workspace min-h-[calc(100dvh-76px)] bg-[#fafaf8] px-5 pb-12 pt-7 text-[#191919] sm:px-8 lg:px-12 lg:pt-10">
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-4 border-b border-[#ddddda] pb-6">
        <div>
          <p className="text-[12px] text-[#73736e]">{today}</p>
          <h1 className="mt-2 text-[32px] font-medium leading-tight tracking-[-.045em] sm:text-[40px]">
            Today&apos;s look
          </h1>
        </div>
        <Link
          href="/outfits/generate"
          className={`${actionClass} border border-[#252525] hover:bg-[#252525] hover:text-white`}
        >
          Create a look <ArrowUpRight className="h-4 w-4" />
        </Link>
      </header>
      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`mx-auto mt-4 max-w-[1200px] border-l-2 py-2 pl-3 text-sm ${message.tone === "error" ? "border-[#b9332a] text-[#a92c24]" : "border-[#191919] text-[#4c4c48]"}`}
        >
          {message.text}
        </p>
      )}

      {outfit ? (
        <section className="mx-auto grid max-w-[1200px] lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_350px]">
          <div className="relative min-w-0 border-b border-[#ddddda] pt-4 lg:border-b-0 lg:border-r lg:pr-8">
            <div className="flex items-center justify-between text-[11px] text-[#73736e]">
              <span>Selected for {userName.split(/\s+/)[0]}</span>
              <span>{outfit.items.length} pieces</span>
            </div>
            <OutfitCanvas items={outfit.items} />
            <div className="mx-auto mb-6 flex max-w-[440px] items-center justify-between gap-3 border-t border-[#ddddda] pt-4">
              <p className="max-w-[280px] text-[12px] leading-relaxed text-[#73736e]">
                Your uploaded photos, arranged as a look.
              </p>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={refreshDaily}
                  disabled={!!busy}
                  className={`${actionClass} px-3 hover:bg-[#edede9]`}
                  aria-label="Suggest another outfit"
                  title="Another look"
                >
                  <RefreshCw
                    className={`h-[18px] w-[18px] ${busy === "refresh" ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={toggleSaved}
                  disabled={!!busy}
                  className={`${actionClass} px-3 hover:bg-[#edede9]`}
                  aria-label={
                    saved ? "Remove outfit from saved looks" : "Save outfit"
                  }
                  aria-pressed={saved}
                  title={saved ? "Saved" : "Save look"}
                >
                  <Bookmark
                    className="h-[18px] w-[18px]"
                    fill={saved ? "currentColor" : "none"}
                  />
                </button>
                <Link
                  href="/wardrobe/new"
                  className={`${actionClass} px-3 hover:bg-[#edede9]`}
                  aria-label="Add clothing"
                  title="Add clothing"
                >
                  <Plus className="h-5 w-5" />
                </Link>
              </div>
            </div>
          </div>
          <aside className="min-w-0 py-8 lg:pl-8 xl:pl-10">
            <p className="text-[11px] uppercase tracking-[.13em] text-[#73736e]">
              The daily selection
            </p>
            <h2 className="mt-3 break-words text-[24px] font-medium leading-[1.2] tracking-[-.035em]">
              {outfit.name}
            </h2>
            <p className="mt-4 text-[13px] leading-relaxed text-[#65655f]">
              {outfit.description}
            </p>
            <ul className="mt-6 border-t border-[#ddddda]">
              {outfit.items.map((item) => (
                <li key={item.id} className="border-b border-[#ddddda]">
                  <Link
                    href={`/wardrobe/${item.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 py-3 hover:text-[#777772]"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-[13px] font-medium">
                        {item.name}
                      </p>
                      <p className="mt-1 text-[11px] text-[#73736e]">
                        {categoryLabel(item.category)} · {item.color_name}
                      </p>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#73736e]" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-start justify-between gap-3 text-[12px]">
              <div className="flex gap-2">
                <CloudSun className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed">
                  {weather ? (
                    <>
                      {Math.round(weather.temperature)}°C · {weather.condition}
                      <br />
                      <span className="text-[#73736e]">
                        {weather.location}
                        {weather.isRain ? " · rain" : ""}
                      </span>
                    </>
                  ) : (
                    <>
                      Seasonal selection
                      <br />
                      <span className="text-[#73736e]">
                        {season} · live weather unavailable
                      </span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={locate}
                disabled={!!busy}
                className="flex min-h-11 items-center gap-1 text-[#65655f] underline underline-offset-4 disabled:opacity-40"
                aria-label="Use my location for weather"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {busy === "locate" ? "Locating" : "Locate"}
              </button>
            </div>
            <button
              type="button"
              onClick={wearToday}
              disabled={!!busy}
              className={`${actionClass} mt-7 w-full bg-[#191919] text-white hover:bg-[#3b3b37]`}
            >
              {busy === "wear" ? "Logging outfit…" : "Wear today"}
              <Check className="h-4 w-4" />
            </button>
            <Link
              href={`/outfits/${outfit.id}`}
              className="mt-2 flex min-h-11 items-center justify-center gap-2 text-[12px] text-[#65655f] hover:text-black"
            >
              Outfit details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <details className="mt-5 border-t border-[#ddddda] pt-4">
              <summary className="min-h-8 cursor-pointer text-[12px]">
                Why this combination · {Math.round(outfit.score)}/100
              </summary>
              <div className="mt-4 space-y-4 text-[12px] leading-relaxed text-[#65655f]">
                {strongest.map((part) => (
                  <p key={part.key}>
                    <span className="font-medium text-[#191919]">
                      {part.label}.{" "}
                    </span>
                    {part.explanation}
                  </p>
                ))}
                {weakest && weakest.score < 0.55 && (
                  <p>Consider: {weakest.explanation}</p>
                )}
                <ScoreBars breakdown={outfit.breakdown} />
              </div>
            </details>
            <p className="mt-5 text-[11px] leading-relaxed text-[#73736e]">
              Rule-based outfit scoring.{" "}
              {aiConfigured
                ? "AI clothing recognition connected."
                : "AI clothing recognition not connected."}
            </p>
          </aside>
        </section>
      ) : (
        <section className="mx-auto grid max-w-[1200px] gap-12 border-b border-[#ddddda] py-14 lg:grid-cols-[1.3fr_1fr] lg:py-20">
          <div>
            <p className="text-[12px] text-[#73736e]">Your first look</p>
            <h2 className="mt-5 max-w-md text-[38px] font-medium leading-[1.05] tracking-[-.055em]">
              {insights.total === 0
                ? "Start with what you wear."
                : "Complete the look."}
            </h2>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-[#65655f]">
              {dailyError ||
                "Add a top, a bottom and shoes. Your daily selection will appear here."}
            </p>
            <Link
              href="/wardrobe/new"
              className={`${actionClass} mt-8 bg-[#191919] text-white hover:bg-[#3b3b37]`}
            >
              Add clothing <Plus className="h-4 w-4" />
            </Link>
          </div>
          <ol className="border-t border-[#ddddda]">
            {[
              {
                categories: ["tshirt", "shirt", "hoodie", "sweater"],
                label: "A top",
              },
              { categories: ["pants", "jeans", "shorts"], label: "A bottom" },
              {
                categories: ["shoes", "sneakers", "boots"],
                label: "A pair of shoes",
              },
            ].map((step, i) => {
              const done = insights.byCategory.some((c) =>
                step.categories.includes(c.category),
              );
              return (
                <li key={step.label} className="border-b border-[#ddddda]">
                  <Link
                    href="/wardrobe/new"
                    className="flex min-h-20 items-center gap-5 text-sm"
                  >
                    <span className="text-[12px] text-[#8b8b85]">0{i + 1}</span>
                    <span className="flex-1">{step.label}</span>
                    {done ? (
                      <Check className="h-4 w-4" aria-label="Added" />
                    ) : (
                      <Plus className="h-4 w-4" aria-label="Add item" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="mx-auto max-w-[1200px] border-t border-[#ddddda] py-7">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <h2 className="text-[15px] font-medium tracking-[-.02em]">
            In your wardrobe
          </h2>
          <Link
            href="/wardrobe"
            className="flex min-h-11 items-center gap-2 text-[12px] text-[#65655f]"
          >
            View wardrobe <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-4 text-[13px]">
          {[
            { label: "pieces", value: insights.total },
            { label: "wears logged", value: insights.totalWears },
            { label: "not yet worn", value: insights.neverWorn },
            { label: "saved looks", value: savedCount },
          ].map((stat) => (
            <div key={stat.label} className="flex gap-2">
              <dd className="font-medium">{stat.value}</dd>
              <dt className="text-[#73736e]">{stat.label}</dt>
            </div>
          ))}
        </dl>
        <div className="mt-7 flex flex-wrap gap-x-7 gap-y-2 border-t border-[#e5e5e0] pt-4">
          {[
            { href: "/stylist", label: "Ask the stylist" },
            { href: "/calendar", label: "Plan the week" },
            { href: "/tryon", label: "Try-on" },
            { href: "/history", label: "Wear history" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center gap-2 text-[12px] hover:underline"
            >
              {link.label}
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          ))}
        </div>
      </section>
      {recentSaved.length > 0 && (
        <section className="mx-auto max-w-[1200px] border-t border-[#ddddda] py-7">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-medium">Saved for another day</h2>
            <Link
              href="/saved"
              className="min-h-11 py-3 text-[12px] text-[#65655f]"
            >
              View all
            </Link>
          </div>
          <ul>
            {recentSaved.map((look) => {
              const lookSaved = recentStates[look.id] ?? look.saved;
              return (
                <li
                  key={look.id}
                  className="flex items-center gap-3 border-b border-[#e5e5e0]"
                >
                  <Link
                    href={`/outfits/${look.id}`}
                    className="flex min-w-0 flex-1 items-center gap-4 py-4"
                  >
                    <div className="flex h-16 w-24 shrink-0 items-center gap-1">
                      {look.items
                        .slice(0, 3)
                        .filter((item) => item.has_image)
                        .map((item) => (
                          <img
                            key={item.id}
                            src={itemImageUrl(item.id, "thumb")}
                            alt={item.name}
                            loading="lazy"
                            className="h-full min-w-0 flex-1 object-contain"
                          />
                        ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13px] font-medium">
                        {look.name}
                      </p>
                      <p className="mt-1 text-[11px] text-[#73736e]">
                        {look.items.length} pieces
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleRecentSaved(look)}
                    disabled={!!busy}
                    aria-label={`${lookSaved ? "Unsave" : "Save"} recent look: ${look.name}`}
                    aria-pressed={lookSaved}
                    className={`${actionClass} shrink-0 px-3 hover:bg-[#edede9]`}
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={lookSaved ? "currentColor" : "none"}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {insights.suggestions.length > 0 && (
        <details className="mx-auto max-w-[1200px] border-t border-[#ddddda] py-5">
          <summary className="min-h-8 cursor-pointer text-[13px]">
            Wardrobe notes
          </summary>
          <ul className="mt-5 grid gap-6 md:grid-cols-2">
            {insights.suggestions.map((note) => (
              <li key={note.title}>
                <p className="text-[13px] font-medium">{note.title}</p>
                <p className="mt-2 max-w-md text-[12px] leading-relaxed text-[#65655f]">
                  {note.reason}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
