"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Bookmark, BookmarkCheck } from "lucide-react";
import { OutfitBoard } from "@/components/OutfitBoard";
import { ScoreDial, buttonClass, cn } from "@/components/ui";
import { OCCASION_MAP, STYLE_MAP } from "@/lib/catalog";
import { patchJson } from "@/lib/client";
import type { Outfit } from "@/lib/types";

export function OutfitCard({
  outfit,
  rank,
  onSavedChange,
  className,
}: {
  outfit: Outfit;
  rank?: number;
  onSavedChange?: (saved: boolean) => void;
  className?: string;
}) {
  const [saved, setSaved] = useState(outfit.saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggleSaved() {
    setBusy(true);
    setError("");
    try {
      const res = await patchJson<{ outfit: Outfit }>(`/api/outfits/${outfit.id}`, { saved: !saved });
      setSaved(res.outfit.saved);
      onSavedChange?.(res.outfit.saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this outfit.");
    } finally {
      setBusy(false);
    }
  }

  const styleLabel = outfit.style ? STYLE_MAP[outfit.style] ?? outfit.style : null;
  const occasionLabel = outfit.occasion && OCCASION_MAP[outfit.occasion] ? OCCASION_MAP[outfit.occasion].label : null;
  const strongest = [...outfit.breakdown.parts].sort((a, b) => b.score - a.score).slice(0, 2);
  const weakest = [...outfit.breakdown.parts].sort((a, b) => a.score - b.score)[0];

  return (
    <article className={cn("card-hover shadow-soft flex flex-col rounded-[26px] border border-white/70 bg-card p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-muted">
            {rank ? `Look ${String(rank).padStart(2, "0")}` : "Outfit"}
            {styleLabel ? ` · ${styleLabel}` : ""}
          </p>
          <h3 className="mt-1.5 font-display text-[1.5rem] leading-tight tracking-[-0.01em]">{outfit.name}</h3>
        </div>
        <ScoreDial score={outfit.score} size={48} />
      </div>

      <OutfitBoard items={outfit.items} compact className="mb-4" />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {occasionLabel ? <span className="rounded-full bg-paper px-2.5 py-1 text-[11px] font-medium text-muted">{occasionLabel}</span> : null}
        {outfit.weather ? <span className="rounded-full bg-paper px-2.5 py-1 text-[11px] font-medium text-muted">{outfit.weather}</span> : null}
        {outfit.season ? <span className="rounded-full bg-paper px-2.5 py-1 text-[11px] font-medium text-muted">{outfit.season}</span> : null}
        {outfit.source === "daily" ? <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">Daily pick</span> : null}
        {outfit.source === "stylist" ? <span className="rounded-full border border-ink/15 px-2.5 py-1 text-[11px] font-semibold text-ink">Stylist</span> : null}
      </div>

      <div className="flex-1 space-y-2 text-[13px] leading-relaxed">
        {strongest.map((p) => (
          <p key={p.key} className="flex items-start gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <span>
              <span className="font-semibold">{p.label}:</span> <span className="text-muted">{trimSentence(p.explanation, 110)}</span>
            </span>
          </p>
        ))}
        {weakest && weakest.score < 0.55 ? (
          <p className="flex items-start gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
            <span>
              <span className="font-semibold">Watch:</span> <span className="text-muted">{trimSentence(weakest.explanation, 100)}</span>
            </span>
          </p>
        ) : null}
      </div>

      {error ? <p className="mt-3 text-xs text-danger">{error}</p> : null}

      <div className="mt-5 flex items-center gap-2 border-t border-ink/5 pt-4">
        <button type="button" onClick={toggleSaved} disabled={busy} className={buttonClass(saved ? "secondary" : "primary", "sm", "flex-1")}>
          {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
          {saved ? "Saved" : "Save outfit"}
        </button>
        <Link href={`/outfits/${outfit.id}`} className={buttonClass("ghost", "sm", "border border-ink/10")}>
          Details
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

function trimSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return lastStop > 40 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
}
