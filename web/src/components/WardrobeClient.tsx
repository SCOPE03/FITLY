"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Heart, Search, SlidersHorizontal, UploadCloud } from "lucide-react";
import { CATEGORIES } from "@/lib/catalog";
import { api, cn, patchJson } from "@/lib/client";
import type { WardrobeInsights } from "@/lib/insights";
import type { ClothingItem } from "@/lib/types";
import { ItemCard } from "@/components/ItemCard";
import { InsightsPanel } from "@/components/InsightsPanel";
import { Button, Chip, EmptyState, Input, Notice, Select, buttonClass } from "@/components/ui";

type Props = { initialItems: ClothingItem[]; initialInsights: WardrobeInsights };

export function WardrobeClient({ initialItems, initialInsights }: Props) {
  const [items, setItems] = useState(initialItems);
  const [insights, setInsights] = useState(initialInsights);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const first = useRef(true);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of insights.byCategory) map[c.category] = c.count;
    return map;
  }, [insights.byCategory]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (category !== "all") params.set("category", category);
        if (favOnly) params.set("favorite", "1");
        if (sort !== "newest") params.set("sort", sort);
        const data = await api<{ items: ClothingItem[] }>(`/api/items?${params.toString()}`, { signal: controller.signal });
        setItems(data.items);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(e instanceof Error ? e.message : "Could not load your wardrobe.");
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [q, category, favOnly, sort]);

  async function toggleFavorite(item: ClothingItem) {
    const next = !item.favorite;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, favorite: next } : i)));
    try {
      await patchJson(`/api/items/${item.id}`, { favorite: next });
      setInsights((prev) => ({ ...prev, favorites: Math.max(0, prev.favorites + (next ? 1 : -1)) }));
    } catch (e) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, favorite: !next } : i)));
      setError(e instanceof Error ? e.message : "Could not update favourite.");
    }
  }

  const hasFilters = q.trim() !== "" || category !== "all" || favOnly;
  const total = insights.total;
  const hero = (
    <section className="relative min-h-[330px] overflow-hidden border border-line bg-card">
      <Image
        src="/fitly-model-reference.png"
        alt="Monochrome editorial portrait in tailored black clothing"
        fill
        sizes="(min-width: 1024px) 52vw, 100vw"
        className="absolute inset-y-0 right-0 h-full w-[52%] object-cover object-[center_28%] opacity-80 grayscale"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d0f] via-[#0b0d0f]/95 via-52% to-[#0b0d0f]/15" aria-hidden="true" />
      <div className="relative grid min-h-[330px] items-end gap-8 p-7 sm:p-9 lg:grid-cols-[1fr_320px] lg:p-10">
        <div className="max-w-2xl self-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#d65a63]">Your wardrobe</p>
          <h1 className="mt-5 max-w-xl font-display text-[52px] leading-[0.88] tracking-[-0.055em] text-[#f1efe9] sm:text-[74px]">
            Your <span className="text-[#b82432]">Wardrobe.</span>
          </h1>
          <p className="mt-5 max-w-md text-[14px] leading-6 text-[#c7c5be]">A curated collection of your style, ready for the perfect outfit.</p>
          <div className="mt-8 flex flex-wrap gap-6 border-t border-white/20 pt-5 text-[11px] text-[#a8aaa5]">
            <span><strong className="mr-2 text-[25px] font-normal text-[#f1efe9]">{total}</strong> Items</span>
            <span><strong className="mr-2 text-[25px] font-normal text-[#f1efe9]">{insights.byCategory.filter((c) => c.count > 0).length}</strong> Categories</span>
            <span><strong className="mr-2 text-[25px] font-normal text-[#f1efe9]">{total > 0 ? 100 : 0}%</strong> Complete</span>
          </div>
        </div>
        <Link href="/wardrobe/new" className="group flex min-h-[190px] flex-col items-center justify-center border border-dashed border-white/55 bg-[#111416]/80 px-6 text-center backdrop-blur-sm transition-colors hover:border-[#d65a63] hover:bg-[#171b1e]/90">
          <UploadCloud className="h-9 w-9 text-[#f1efe9] transition-transform group-hover:-translate-y-1" strokeWidth={1.3} />
          <span className="mt-4 font-display text-[25px] leading-none text-[#f1efe9]">Add your clothing</span>
          <span className="mt-2 text-[12px] text-[#a8aaa5]">Drop or choose photos to upload</span>
          <span className={cn(buttonClass("primary", "sm"), "mt-5")}>Upload files <span aria-hidden="true">→</span></span>
        </Link>
      </div>
    </section>
  );

  if (total === 0) {
    return (
      <div className="space-y-6">
        {hero}
        <section className="border-y border-line py-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Your collection</p>
          <p className="mt-3 text-[14px] text-muted">Add three real pieces to unlock outfit generation, styling suggestions, and your first complete edit.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {hero}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.7} />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, colour, pattern, material or style…" className="pl-9" aria-label="Search wardrobe" />
          </div>
          <div className="flex items-center gap-2.5">
            <Chip active={favOnly} onClick={() => setFavOnly((v) => !v)} aria-pressed={favOnly}>
              <Heart className="h-3.5 w-3.5" fill={favOnly ? "currentColor" : "none"} /> Favourites
            </Chip>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
              <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort wardrobe" className="h-9 w-[150px] text-xs">
                <option value="newest">Newest first</option>
                <option value="wear">Most worn</option>
                <option value="least">Least worn</option>
                <option value="name">Name A–Z</option>
              </Select>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={category === "all"} onClick={() => setCategory("all")}>
            All <span className={cn("tabular-nums", category === "all" ? "text-paper/60" : "text-muted")}>{total}</span>
          </Chip>
          {CATEGORIES.filter((c) => (counts[c.id] ?? 0) > 0 || category === c.id).map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.plural} <span className={cn("tabular-nums", category === c.id ? "text-paper/60" : "text-muted")}>{counts[c.id] ?? 0}</span>
            </Chip>
          ))}
        </div>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}

      {loading ? (
        <p className="text-[12px] text-muted">Updating…</p>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title="No pieces match"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQ("");
                setCategory("all");
                setFavOnly(false);
              }}
            >
              Clear filters
            </Button>
          }
        >
          {hasFilters ? "Try a different search or clear the filters." : "Add clothes to see them here."}
        </EmptyState>
      ) : (
        <div className={cn("grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4", loading && "opacity-60 transition-opacity")}>
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onFavorite={toggleFavorite} />
          ))}
        </div>
      )}

      <InsightsPanel insights={insights} />
    </div>
  );
}
