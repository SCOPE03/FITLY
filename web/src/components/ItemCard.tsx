"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import type { ClothingItem } from "@/lib/types";
import { categoryLabel } from "@/lib/catalog";
import { itemImageUrl, cn } from "@/lib/client";
import { Hanger } from "@/components/ui";

export function sourceBadge(item: Pick<ClothingItem, "analysis_source" | "analysis_provider">) {
  const base =
    "inline-flex items-center gap-1 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-semibold text-ink/70 shadow-[0_6px_16px_-12px_rgba(29,29,43,0.35)] backdrop-blur";
  switch (item.analysis_source) {
    case "ai":
      return <span className={base}>AI · {item.analysis_provider || "vision"}</span>;
    case "local_cv":
      return <span className={base}>Local colour</span>;
    case "manual":
      return <span className={base}>Edited</span>;
    default:
      return <span className={base}>Estimated</span>;
  }
}

export function ItemCard({
  item,
  onFavorite,
  className,
}: {
  item: ClothingItem;
  onFavorite?: (item: ClothingItem) => void;
  className?: string;
}) {
  return (
    <article className={cn("group relative", className)}>
      <Link href={`/wardrobe/${item.id}`} className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
        <div className="shadow-soft rounded-[24px] border border-white/70 bg-card p-2 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_22px_46px_-20px_rgba(36,36,74,0.4)]">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-paper">
            {item.has_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={itemImageUrl(item.id, "thumb")}
                alt={item.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink/40" style={{ backgroundColor: `${item.color_hex}1f` }}>
                <Hanger className="h-10 w-10" />
                <span className="text-[11px] font-medium text-ink/45">No photo yet</span>
              </div>
            )}
            <div className="absolute left-2.5 top-2.5">{sourceBadge(item)}</div>
            {item.favorite ? (
              <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-ink/90 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                <Heart className="h-2.5 w-2.5 fill-current" /> Saved
              </span>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex items-start justify-between gap-3 px-0.5">
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold leading-snug">{item.name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: item.color_hex }} />
              <span className="truncate">
                {categoryLabel(item.category)} · {item.color_name}
                {item.wear_count > 0 ? ` · worn ${item.wear_count}×` : ""}
              </span>
            </p>
          </div>
        </div>
      </Link>
      {onFavorite ? (
        <button
          type="button"
          onClick={() => onFavorite(item)}
          className={cn(
            "absolute right-3.5 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors",
            item.favorite
              ? "border-ink bg-ink text-white shadow-[0_8px_18px_-12px_rgba(29,29,43,0.6)]"
              : "border-white bg-card/90 text-ink/60 shadow-[0_8px_18px_-12px_rgba(29,29,43,0.3)] hover:border-ink/20 hover:text-ink",
          )}
          aria-label={item.favorite ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`}
          aria-pressed={item.favorite}
        >
          <Heart className="h-3.5 w-3.5" fill={item.favorite ? "currentColor" : "none"} strokeWidth={1.9} />
        </button>
      ) : null}
    </article>
  );
}
