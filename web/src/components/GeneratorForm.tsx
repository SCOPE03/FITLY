"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CloudSun, MapPin, Wand2 } from "lucide-react";
import { COLOR_NAMES, OCCASIONS, SEASONS, STYLES, categoryRole, seasonForDate, type ItemRole } from "@/lib/catalog";
import { api } from "@/lib/client";
import type { ClothingItem, Profile, WeatherInfo } from "@/lib/types";
import { Button, Chip, Field, Notice, PageHeader, Select, buttonClass } from "@/components/ui";

const ROLE_LABELS: { role: ItemRole; label: string }[] = [
  { role: "top", label: "Tops" },
  { role: "bottom", label: "Bottoms" },
  { role: "outer", label: "Outerwear" },
  { role: "shoes", label: "Shoes" },
  { role: "accessory", label: "Accessories" },
];

export function GeneratorForm({ items, profile, initialAnchor }: { items: ClothingItem[]; profile: Profile; initialAnchor?: string }) {
  const router = useRouter();
  const [style, setStyle] = useState<string>(profile.preferred_styles[0] ?? "");
  const [occasion, setOccasion] = useState<string>(profile.preferred_occasions[0] ?? "everyday");
  const [season, setSeason] = useState<string>(seasonForDate());
  const [colors, setColors] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string>(initialAnchor ?? "");
  const [count, setCount] = useState(4);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherError, setWeatherError] = useState("");
  const [weatherLoading, setWeatherLoading] = useState(false);

  const anchorGroups = useMemo(() => {
    return ROLE_LABELS.map((g) => ({ ...g, items: items.filter((i) => categoryRole(i.category) === g.role) })).filter((g) => g.items.length > 0);
  }, [items]);

  const missing = useMemo(() => {
    const missingRoles: string[] = [];
    if (!items.some((i) => categoryRole(i.category) === "top")) missingRoles.push("a top");
    if (!items.some((i) => categoryRole(i.category) === "bottom")) missingRoles.push("a bottom");
    if (!items.some((i) => categoryRole(i.category) === "shoes")) missingRoles.push("shoes");
    return missingRoles;
  }, [items]);

  async function loadWeather() {
    setWeatherLoading(true);
    setWeatherError("");
    try {
      const data = await api<{ weather: WeatherInfo }>("/api/weather");
      setWeather(data.weather);
    } catch (e) {
      setWeather(null);
      setWeatherError(e instanceof Error ? e.message : "Weather is not available.");
    } finally {
      setWeatherLoading(false);
    }
  }

  useEffect(() => {
    if (profile.city) loadWeather();
  }, [profile.city]);

  function submit() {
    const params = new URLSearchParams();
    if (style) params.set("style", style);
    if (occasion) params.set("occasion", occasion);
    if (season) params.set("season", season);
    if (colors.length) params.set("colors", colors.join(","));
    if (anchor) params.set("anchor", anchor);
    params.set("count", String(count));
    router.push(`/outfits/results?${params.toString()}`);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Outfit generator"
        title="Build a look from your wardrobe"
        description="Set the brief. FiTLY searches only the clothes you own, scores every combination, and explains why the best ones work."
        actions={
          <Link href="/stylist" className={buttonClass("secondary", "md")}>
            Ask the stylist instead
          </Link>
        }
      />

      {missing.length > 0 ? (
        <Notice tone="warn" className="mb-7">
          FiTLY needs {missing.join(", ")} before it can build complete outfits.{" "}
          <Link href="/wardrobe/new" className="font-medium underline decoration-line underline-offset-4">
            Add clothing
          </Link>{" "}
          — a few photos is enough to start.
        </Notice>
      ) : null}

      <div className="grid gap-9 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-7 rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Fashion style" htmlFor="gen-style">
              <Select id="gen-style" value={style} onChange={(e) => setStyle(e.target.value)}>
                <option value="">Use my style profile</option>
                {STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Occasion" htmlFor="gen-occasion">
              <Select id="gen-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
                {OCCASIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Season" htmlFor="gen-season">
              <Select id="gen-season" value={season} onChange={(e) => setSeason(e.target.value)}>
                {SEASONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Number of outfits" htmlFor="gen-count">
              <Select id="gen-count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} outfit{n === 1 ? "" : "s"}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Build around a piece" hint="optional" htmlFor="gen-anchor">
            <Select id="gen-anchor" value={anchor} onChange={(e) => setAnchor(e.target.value)}>
              <option value="">No anchor — show me the best options</option>
              {anchorGroups.map((g) => (
                <optgroup key={g.role} label={g.label}>
                  {g.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} · {i.color_name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>

          <div>
            <p className="mb-1.5 flex items-baseline justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
              <span>Preferred colours</span>
              <span className="normal-case tracking-normal text-muted/80">optional — FiTLY favours these</span>
            </p>
            <div className="flex max-h-[168px] flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-line-soft p-3">
              {COLOR_NAMES.map((c) => (
                <Chip
                  key={c}
                  active={colors.includes(c)}
                  onClick={() => setColors((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c].slice(0, 6)))}
                  aria-pressed={colors.includes(c)}
                  className="py-1 text-[11px]"
                >
                  {c}
                </Chip>
              ))}
            </div>
            <p className="mt-1.5 text-[11.5px] text-muted">
              {profile.avoided_colors.length ? `Colours you avoid (${profile.avoided_colors.join(", ")}) are penalised automatically.` : "Set colours to avoid in your Fashion Profile."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line-soft pt-6">
            <Button type="submit" size="lg" disabled={missing.length > 0}>
              <Wand2 className="h-4 w-4" /> Generate outfits
            </Button>
            <span className="text-[12px] text-muted">Every result uses real items from your wardrobe.</span>
          </div>
        </form>

        <aside className="space-y-5">
          <div className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5">
            <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              <CloudSun className="h-4 w-4" /> Weather context
            </p>
            {weather ? (
              <div className="mt-3">
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[2.6rem] leading-none">{Math.round(weather.temperature)}°</span>
                  <span className="text-[13px] text-muted">{weather.condition}{weather.isRain ? " · rain" : ""}</span>
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted">
                  <MapPin className="h-3.5 w-3.5" /> {weather.location}
                </p>
                <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                  {weather.temperature <= 8
                    ? "Cold — FiTLY will require a warm layer where possible."
                    : weather.temperature <= 15
                      ? "Cool — jackets and warmer fabrics score higher."
                      : weather.temperature <= 23
                        ? "Mild — light layers work well."
                        : "Warm — breathable pieces and no heavy outerwear."}
                  {weather.isRain ? " Rain expected — outer layers and sturdy shoes are favoured." : ""}
                </p>
              </div>
            ) : weatherError ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">{weatherError}</p>
            ) : (
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                {profile.city ? "Loading live weather…" : "No city saved, so FiTLY uses a seasonal temperature estimate. Add your city in Settings for live weather."}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-[12px]">
              {profile.city ? (
                <button type="button" onClick={loadWeather} disabled={weatherLoading} className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink disabled:opacity-50">
                  {weatherLoading ? "Refreshing…" : "Refresh weather"}
                </button>
              ) : (
                <Link href="/settings" className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                  Set your city
                </Link>
              )}
            </div>
          </div>

          <div className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">How ranking works</p>
            <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-muted">
              <li><span className="font-medium text-ink">Colour 30%</span> — neutral anchors, tonal pairs, accent control.</li>
              <li><span className="font-medium text-ink">Style 20%</span> — how well pieces match the requested style.</li>
              <li><span className="font-medium text-ink">Occasion 20%</span> — formality against the event.</li>
              <li><span className="font-medium text-ink">Weather 15%</span> — warmth, season and rain checks.</li>
              <li><span className="font-medium text-ink">Proportions 10%</span> — fit balance between pieces.</li>
              <li><span className="font-medium text-ink">Preference 5%</span> — profile plus learned feedback.</li>
            </ul>
            <p className="mt-3 text-[11.5px] text-muted">Recently worn and recently suggested combinations are skipped.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
