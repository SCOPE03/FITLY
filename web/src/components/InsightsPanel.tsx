import Link from "next/link";
import { Lightbulb, ShoppingBag } from "lucide-react";
import type { WardrobeInsights } from "@/lib/insights";
import { colorHexSafe } from "@/lib/insights";
import { categoryLabel } from "@/lib/catalog";
import { itemImageUrl } from "@/lib/client";
import { Hanger, SectionLabel } from "@/components/ui";

function ItemThumb({
  item,
}: {
  item: { id: string; name: string; has_image?: boolean; color_hex: string };
}) {
  if (item.has_image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={itemImageUrl(item.id, "thumb")} alt="" className="h-9 w-9 rounded-[18px] border border-white/70 bg-card/90 object-cover" loading="lazy" />
    );
  }
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-[18px] border border-white/70 bg-card/90">
      <Hanger className="h-5 w-5 text-ink/40" />
    </span>
  );
}

export function InsightsPanel({ insights }: { insights: WardrobeInsights }) {
  if (insights.total === 0) return null;
  const maxCategory = Math.max(1, ...insights.byCategory.map((c) => c.count));
  return (
    <section className="shadow-soft rounded-[30px] border border-white/70 bg-card/90 p-6 md:p-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Wardrobe intelligence</SectionLabel>
          <h2 className="mt-3 font-display text-[1.9rem] leading-tight tracking-[-0.01em]">What your wardrobe says</h2>
        </div>
        <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">{insights.wearCoverage}% of your pieces have been worn</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-5">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">Categories</p>
            <ul className="mt-3 space-y-2">
              {insights.byCategory.map((c) => (
                <li key={c.category} className="flex items-center gap-3 text-[13px]">
                  <span className="w-24 shrink-0 truncate font-medium">{categoryLabel(c.category)}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-card/90">
                    <span className="block h-full bg-ink" style={{ width: `${(c.count / maxCategory) * 100}%` }} />
                  </span>
                  <span className="w-5 text-right font-mono text-[11px] text-muted">{c.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">Colour mix</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {insights.colorMix.map((c) => (
                <span key={c.color_name} className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-card/90 px-2.5 py-1 text-[9.5px] uppercase text-ink/70">
                  <span className="inline-block h-2 w-2 rounded-full border border-black/10" style={{ backgroundColor: colorHexSafe(c.color_name) }} />
                  {c.color_name} <span className="text-muted">×{c.count}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">Most worn</p>
            <ul className="mt-3 space-y-2">
              {insights.mostWorn.map(({ item, wears }) => (
                <li key={item.id} className="flex items-center justify-between text-[13px]">
                  <Link href={`/wardrobe/${item.id}`} className="flex min-w-0 items-center gap-2.5 hover:underline">
                    <ItemThumb item={item} />
                    <span className="truncate">{item.name}</span>
                  </Link>
                  <span className="font-mono text-[10px] uppercase text-muted">{wears}×</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">Least used</p>
            <ul className="mt-3 space-y-2">
              {insights.leastUsed.map(({ item, wears }) => (
                <li key={item.id} className="flex items-center justify-between text-[13px]">
                  <Link href={`/wardrobe/${item.id}`} className="flex min-w-0 items-center gap-2.5 hover:underline">
                    <ItemThumb item={item} />
                    <span className="truncate">{item.name}</span>
                  </Link>
                  <span className="font-mono text-[10px] uppercase text-muted">{wears}×</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-ink/80">
              <Lightbulb className="h-3.5 w-3.5" /> Missing essentials
            </p>
            {insights.missingEssentials.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted">The core essentials are covered. Your wardrobe has every base piece FiTLY checks for.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {insights.missingEssentials.map((e) => (
                  <li key={e.id} className="text-[13px]">
                    <span className="font-semibold">{e.label}</span>
                    <span className="block text-[12px] leading-relaxed text-muted">{e.hint}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-2xl bg-paper p-4">
            <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-ink/80">
              <ShoppingBag className="h-3.5 w-3.5" /> Shopping ideas
            </p>
            <p className="mt-1.5 text-[11.5px] text-muted">Suggestions only — none of these are in your wardrobe.</p>
            <ul className="mt-3 space-y-3">
              {insights.suggestions.map((s) => (
                <li key={s.title} className="text-[13px]">
                  <span className="font-semibold">{s.title}</span>
                  <span className="block text-[12px] leading-relaxed text-muted">{s.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
