"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CloudSun, MapPin, RefreshCw } from "lucide-react";
import { OCCASION_MAP, STYLE_MAP } from "@/lib/catalog";
import { postJson } from "@/lib/client";
import type { Outfit, WeatherInfo } from "@/lib/types";
import { OutfitCard } from "@/components/OutfitCard";
import { Button, EmptyState, Notice, Skeleton, buttonClass } from "@/components/ui";

type GenResponse = { outfits: Outfit[]; weather: WeatherInfo | null; season: string };

export function ResultsClient() {
  const params = useSearchParams();
  const [data, setData] = useState<GenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  const style = params.get("style") ?? "";
  const occasion = params.get("occasion") ?? "";
  const season = params.get("season") ?? "";
  const anchor = params.get("anchor") ?? "";
  const colors = (params.get("colors") ?? "").split(",").filter(Boolean);
  const count = Math.min(6, Math.max(1, Number(params.get("count") ?? 4) || 4));

  const generate = useCallback(async () => {
    const id = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await postJson<GenResponse>("/api/outfits/generate", {
        style: style || undefined,
        occasion: occasion || undefined,
        season: season || undefined,
        colors: colors.length ? colors : undefined,
        anchorItemId: anchor || undefined,
        count,
      });
      if (id === requestRef.current) setData(res);
    } catch (e) {
      if (id === requestRef.current) setError(e instanceof Error ? e.message : "Could not generate outfits.");
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, occasion, season, anchor, colors.join(","), count]);

  useEffect(() => {
    generate();
  }, [generate]);

  const backParams = new URLSearchParams();
  if (style) backParams.set("anchor", anchor);
  if (occasion) backParams.set("occasion", occasion);
  if (season) backParams.set("season", season);
  if (count) backParams.set("count", String(count));

  const brief = [
    style ? STYLE_MAP[style] ?? style : "Your style profile",
    occasion && OCCASION_MAP[occasion] ? OCCASION_MAP[occasion].label : "Everyday",
    data?.season ?? season,
    colors.length ? `Colours: ${colors.join(", ")}` : null,
    anchor ? "Built around your chosen piece" : null,
  ].filter(Boolean) as string[];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/outfits/generate?${backParams.toString()}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Adjust the brief
        </Link>
        <Button variant="secondary" size="sm" onClick={generate} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" /> Generate again
        </Button>
      </div>

      <header className="mb-8 border-b border-line pb-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Outfit results</p>
        <h1 className="mt-3 font-display text-[2.5rem] leading-[1.02] md:text-[3.1rem]">
          {loading ? "Building looks…" : data && data.outfits.length > 0 ? `${data.outfits.length} look${data.outfits.length === 1 ? "" : "s"} from your wardrobe` : "Outfit results"}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {brief.map((b) => (
            <span key={b} className="rounded-[2px] border border-line bg-card px-2.5 py-1 text-[11.5px] text-muted">
              {b}
            </span>
          ))}
        </div>
        {data?.weather ? (
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CloudSun className="h-4 w-4" /> {Math.round(data.weather.temperature)}°C · {data.weather.condition}
              {data.weather.isRain ? " · rain" : ""}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> {data.weather.location}
            </span>
            <span>Live weather from Open-Meteo shaped warmth and layering scores.</span>
          </p>
        ) : (
          <p className="mt-4 text-[12.5px] text-muted">Weather used a seasonal estimate. Add your city in Settings for live conditions.</p>
        )}
      </header>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5">
              <div className="mb-4 flex items-center justify-between">
                <Skeleton className="h-8 w-44" />
                <Skeleton className="h-12 w-12 rounded-full" />
              </div>
              <Skeleton className="mb-4 aspect-[4/3] w-full" />
              <Skeleton className="mb-2 h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="space-y-5">
          <Notice tone="error">{error}</Notice>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/wardrobe/new" className={buttonClass("primary", "md")}>
              Add clothing
            </Link>
            <Link href="/outfits/generate" className={buttonClass("secondary", "md")}>
              Change the brief
            </Link>
          </div>
        </div>
      ) : data && data.outfits.length === 0 ? (
        <EmptyState title="No fresh combinations found" action={<Link href="/wardrobe/new" className={buttonClass("primary", "md")}>Add more pieces</Link>}>
          Every matching combination may have been suggested recently, or the wardrobe is too small for this brief. Add a few pieces or change the brief.
        </EmptyState>
      ) : data ? (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {data.outfits.map((outfit, i) => (
              <OutfitCard key={outfit.id} outfit={outfit} rank={i + 1} />
            ))}
          </div>
          <p className="mt-8 text-[12px] leading-relaxed text-muted">
            Scores come from real compatibility rules — colour harmony, style tags, formality, weather, fit balance and your profile. Open any look for the full
            breakdown. Nothing here is invented: every item is yours.
          </p>
        </>
      ) : null}
    </div>
  );
}
