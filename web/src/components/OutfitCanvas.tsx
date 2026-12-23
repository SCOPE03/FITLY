/* eslint-disable @next/next/no-img-element -- Render original photos from private, cookie-authenticated wardrobe endpoints. */
import Link from "next/link";
import { categoryRole } from "@/lib/catalog";
import { itemImageUrl, cn } from "@/lib/client";
import type { ClothingItem } from "@/lib/types";
import { Hanger } from "@/components/ui";

function Garment({
  item,
  className,
}: {
  item: ClothingItem;
  className?: string;
}) {
  return (
    <Link
      href={`/wardrobe/${item.id}`}
      title={item.name}
      className={cn(
        "group flex min-h-0 min-w-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#191919]",
        className,
      )}
    >
      {item.has_image ? (
        <img
          src={itemImageUrl(item.id, "full")}
          alt={item.name}
          className="h-full max-h-full w-full object-contain motion-safe:transition-transform motion-safe:duration-200 [@media(hover:hover)]:group-hover:scale-[1.025]"
        />
      ) : (
        <span className="flex flex-col items-center gap-2 text-[#71716b]">
          <Hanger className="h-10 w-10" />
          <span className="text-xs">{item.name} · no photo</span>
        </span>
      )}
    </Link>
  );
}

/** Composes only uploaded clothing photos; no cutouts or generated pieces are substituted. */
export function OutfitCanvas({ items }: { items: ClothingItem[] }) {
  const accessories = items.filter((i) =>
    ["accessory", "other"].includes(categoryRole(i.category)),
  );
  const upper = items.filter((i) =>
    ["top", "outer"].includes(categoryRole(i.category)),
  );
  const lower = items.filter((i) => categoryRole(i.category) === "bottom");
  const shoes = items.filter((i) => categoryRole(i.category) === "shoes");
  return (
    <div
      className="mx-auto grid w-full max-w-[420px] grid-rows-[32px_135px_160px_55px] gap-2 px-7 py-4 sm:grid-rows-[64px_210px_230px_80px] sm:gap-3 sm:px-10 sm:py-6"
      aria-label="Today's outfit, composed from your wardrobe photos"
    >
      <div className="flex min-h-0 justify-center gap-5">
        {accessories.map((item) => (
          <Garment key={item.id} item={item} className="w-[75px]" />
        ))}
      </div>
      <div className="flex min-h-0 justify-center gap-3">
        {upper.map((item) => (
          <Garment key={item.id} item={item} className="flex-1" />
        ))}
      </div>
      <div className="flex min-h-0 justify-center gap-3">
        {lower.map((item) => (
          <Garment key={item.id} item={item} className="max-w-[160px] flex-1" />
        ))}
      </div>
      <div className="flex min-h-0 justify-center gap-3">
        {shoes.map((item) => (
          <Garment key={item.id} item={item} className="max-w-[145px] flex-1" />
        ))}
      </div>
    </div>
  );
}
