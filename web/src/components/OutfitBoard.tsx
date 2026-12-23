import { categoryLabel, categoryRole } from "@/lib/catalog";
import { cn, itemImageUrl } from "@/lib/client";
import type { ClothingItem } from "@/lib/types";
import { Hanger } from "@/components/ui";

const ROLE_ORDER: Record<string, number> = { top: 0, bottom: 1, outer: 2, shoes: 3, accessory: 4, other: 5 };

function sortForBoard(items: ClothingItem[]): ClothingItem[] {
  return [...items].sort((a, b) => (ROLE_ORDER[categoryRole(a.category)] ?? 9) - (ROLE_ORDER[categoryRole(b.category)] ?? 9));
}

type ImageFor = (item: ClothingItem, variant: "thumb" | "full") => string;

function BoardTile({ item, wide = false, imageFor }: { item: ClothingItem; wide?: boolean; imageFor?: ImageFor }) {
  return (
    <figure className={cn("min-w-0", wide && "col-span-2")}>
      <div className="shadow-soft rounded-[22px] border border-white/70 bg-card p-1.5">
        <div className={cn("relative overflow-hidden rounded-[18px] bg-paper", wide ? "aspect-[16/7]" : "aspect-[4/5]")}>
          {item.has_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageFor ? imageFor(item, "full") : itemImageUrl(item.id, "full")}
              alt={`${item.name} — ${categoryLabel(item.category)}`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink/35" style={{ backgroundColor: `${item.color_hex}22` }}>
              <Hanger className="h-12 w-12" />
            </div>
          )}
          <span className="absolute bottom-2 left-2 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-semibold text-ink backdrop-blur shadow-[0_6px_16px_-12px_rgba(29,29,43,0.3)]">
            {categoryLabel(item.category)}
          </span>
        </div>
      </div>
      <figcaption className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
        <p className="truncate text-[12.5px] font-semibold leading-snug">{item.name}</p>
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] text-muted">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: item.color_hex }} />
          {item.color_name}
        </span>
      </figcaption>
    </figure>
  );
}

/** Mode A: composes the user's actual clothing photos into a lookboard. Photos are never altered. */
export function OutfitBoard({
  items,
  className,
  compact = false,
  imageFor,
}: {
  items: ClothingItem[];
  className?: string;
  compact?: boolean;
  imageFor?: ImageFor;
}) {
  const ordered = sortForBoard(items);
  if (ordered.length === 0) return null;

  if (compact) {
    const shown = ordered.slice(0, 4);
    const oddCompact = shown.length % 2 === 1;
    return (
      <div className={cn("grid grid-cols-2 gap-2", className)}>
        {shown.map((item, i) => {
          const wide = oddCompact && i === shown.length - 1;
          return (
            <div key={item.id} className={cn("shadow-soft rounded-[18px] border border-white/70 bg-card p-1", wide && "col-span-2")}>
              <div className={cn("relative overflow-hidden rounded-[14px] bg-paper", wide ? "aspect-[16/8]" : "aspect-[4/5]")}>
                {item.has_image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageFor ? imageFor(item, "thumb") : itemImageUrl(item.id, "thumb")} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink/35" style={{ backgroundColor: `${item.color_hex}22` }}>
                    <Hanger className="h-8 w-8" />
                  </div>
                )}
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-card/90 px-2 py-0.5 text-[9px] font-semibold text-ink backdrop-blur">
                  {categoryLabel(item.category)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const odd = ordered.length % 2 === 1;
  return (
    <div className={cn("grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-x-5", className)}>
      {ordered.map((item, i) => (
        <BoardTile key={item.id} item={item} wide={odd && i === ordered.length - 1} imageFor={imageFor} />
      ))}
    </div>
  );
}
