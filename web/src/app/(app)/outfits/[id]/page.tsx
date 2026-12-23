import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Camera } from "lucide-react";
import { OutfitActions } from "@/components/OutfitActions";
import { OutfitBoard } from "@/components/OutfitBoard";
import { ScorePanel } from "@/components/ScorePanel";
import { Badge, Hanger, SectionLabel, buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORY_MAP, OCCASION_MAP, STYLE_MAP, categoryRole } from "@/lib/catalog";
import { formatDate, itemImageUrl } from "@/lib/client";
import { getLatestFeedback, getOutfit } from "@/lib/repo";

export const metadata: Metadata = { title: "Outfit Details" };

const SOURCE_LABEL: Record<string, string> = {
  generator: "Outfit generator",
  stylist: "AI stylist",
  daily: "Daily recommendation",
};

export default async function OutfitPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const outfit = getOutfit(user.id, id);
  if (!outfit) notFound();
  const feedback = getLatestFeedback(user.id, id);

  return (
    <div>
      <div className="mb-5">
        <Link href="/saved" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Outfits
        </Link>
      </div>

      <header className="mb-8 flex flex-col gap-5 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Outfit details · {formatDate(outfit.created_at)}</p>
          <h1 className="mt-3 font-display text-[2.5rem] leading-[1.02] md:text-[3.1rem]">{outfit.name}</h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted">{outfit.description}</p>
          <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
            {outfit.style ? <Badge tone="outline">{STYLE_MAP[outfit.style] ?? outfit.style}</Badge> : null}
            {outfit.occasion && OCCASION_MAP[outfit.occasion] ? <Badge tone="outline">{OCCASION_MAP[outfit.occasion].label}</Badge> : null}
            {outfit.season ? <Badge tone="outline">{outfit.season}</Badge> : null}
            {outfit.weather ? <Badge tone="outline">{outfit.weather}</Badge> : null}
            <Badge tone="gold">{SOURCE_LABEL[outfit.source] ?? outfit.source}</Badge>
            {outfit.saved ? <Badge tone="forest">Saved</Badge> : null}
          </div>
        </div>
        <Link href={`/tryon?outfit=${outfit.id}`} className={buttonClass("secondary", "md")}>
          <Camera className="h-4 w-4" /> Virtual try-on
        </Link>
      </header>

      <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-7">
          <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-5 md:p-6">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <div>
                <SectionLabel>Mode A · Real clothing composition</SectionLabel>
                <h2 className="mt-1.5 font-display text-[1.7rem] leading-none">Your actual pieces</h2>
              </div>
              <span className="text-[11px] text-muted">{outfit.items.length} item{outfit.items.length === 1 ? "" : "s"}</span>
            </div>
            <OutfitBoard items={outfit.items} />
            <p className="mt-5 border-t border-line-soft pt-3 text-[11.5px] leading-relaxed text-muted">
              Original clothing photos are shown unchanged — no generated designs. Item names and categories stay visible.
            </p>
          </div>

          <div>
            <SectionLabel>Pieces in this look</SectionLabel>
            <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
              {outfit.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-[13px]">
                  <Link href={`/wardrobe/${item.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
                    {item.has_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={itemImageUrl(item.id, "thumb")} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-2xl border border-white/70 bg-paper object-cover" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/70 bg-paper">
                        <Hanger className="h-6 w-6 text-ink/40" />
                      </span>
                    )}
                    <span className="truncate font-bold">{item.name}</span>
                  </Link>
                  <span className="shrink-0 text-[11.5px] text-muted">
                    {CATEGORY_MAP[categoryRole(item.category)] ? CATEGORY_MAP[item.category]?.label ?? "Clothing" : "Clothing"} · {item.color_name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-8">
          <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-5 md:p-6">
            <SectionLabel>Why this works</SectionLabel>
            <div className="mt-5">
              <ScorePanel breakdown={outfit.breakdown} />
            </div>
          </div>
          <OutfitActions outfitId={outfit.id} saved={outfit.saved} initialFeedback={feedback} />
        </div>
      </div>
    </div>
  );
}
