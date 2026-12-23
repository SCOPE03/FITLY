import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Shirt, Sparkles } from "lucide-react";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader, Notice, SectionLabel, buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { categoryLabel, STYLE_MAP } from "@/lib/catalog";
import { itemImageUrl } from "@/lib/client";
import { getItem, listItems } from "@/lib/repo";
import { findMatches } from "@/lib/styling/engine";

export const metadata: Metadata = { title: "Clothing details" };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const item = getItem(user.id, id);
  if (!item) notFound();
  const matches = findMatches(item, listItems(user.id), 4);
  const palette = item.ai_meta.palette ?? [];

  return (
    <div>
      <div className="mb-5">
        <Link href="/wardrobe" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> My Wardrobe
        </Link>
      </div>
      <PageHeader
        eyebrow={`${categoryLabel(item.category)} · ${item.color_name}`}
        title={item.name}
        description={item.ai_meta.description || item.notes || "Review the AI analysis and correct anything that is not right."}
        actions={
          item.category !== "other" ? (
            <Link href={`/outfits/generate?anchor=${item.id}`} className={buttonClass("secondary", "md")}>
              <Sparkles className="h-4 w-4" /> Build an outfit with this
            </Link>
          ) : undefined
        }
      />

      {item.category === "other" ? (
        <Notice tone="warn" className="mb-7">
          This piece is filed under “Other clothing”, so the outfit generator will not place it in a look yet. Pick a real category below to make it usable.
        </Notice>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-6">
          <div className="shadow-soft overflow-hidden rounded-[26px] border border-white/70 bg-paper">
            <div className="aspect-[4/5]">
              {item.has_image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={itemImageUrl(item.id, "full")} alt={item.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center" style={{ backgroundColor: `${item.color_hex}22` }}>
                  <Shirt className="h-16 w-16 opacity-35" strokeWidth={1} style={{ color: item.color_hex }} />
                </div>
              )}
            </div>
          </div>

          <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-5">
            <SectionLabel>Analysis record</SectionLabel>
            <dl className="mt-3 space-y-2 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Source</dt>
                <dd className="text-right font-medium">
                  {item.analysis_source === "ai"
                    ? `AI vision · ${item.analysis_provider || "gemini"}`
                    : item.analysis_source === "local_cv"
                      ? "Local colour analysis"
                      : item.analysis_source === "manual"
                        ? "Edited by you"
                        : "Category estimate"}
                </dd>
              </div>
              {item.ai_confidence !== null ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">AI confidence</dt>
                  <dd className="font-medium">{Math.round(item.ai_confidence * 100)}%</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Worn</dt>
                <dd className="font-medium">{item.wear_count > 0 ? `${item.wear_count} time${item.wear_count === 1 ? "" : "s"}` : "Not logged yet"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Styles</dt>
                <dd className="text-right font-medium">{item.styles.length ? item.styles.map((s) => STYLE_MAP[s] ?? s).join(", ") : "—"}</dd>
              </div>
            </dl>
            {palette.length ? (
              <div className="mt-4 border-t border-line-soft pt-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Extracted palette</p>
                <div className="mt-2 flex gap-2">
                  {palette.map((p) => (
                    <span key={p.hex} className="flex items-center gap-1.5 rounded-full border border-line px-2 py-1 text-[11px]">
                      <span className="inline-block h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: p.hex }} />
                      {p.hex} <span className="text-muted">{Math.round(p.share * 100)}%</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {item.ai_meta.matching_tips ? (
              <p className="mt-4 border-t border-line-soft pt-4 text-[13px] leading-relaxed text-muted">
                <span className="font-medium text-ink">Styling tip: </span>
                {item.ai_meta.matching_tips}
              </p>
            ) : null}
          </div>

          {matches.length > 0 ? (
            <div>
              <SectionLabel>Pairs well with — real pieces in your wardrobe</SectionLabel>
              <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
                {matches.map((m) => (
                  <li key={m.item.id} className="flex items-center gap-4 py-3">
                    <Link href={`/wardrobe/${m.item.id}`} className="h-16 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/70 bg-paper">
                      {m.item.has_image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={itemImageUrl(m.item.id)} alt={m.item.name} className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center" style={{ backgroundColor: `${m.item.color_hex}22` }}>
                          <Shirt className="h-5 w-5 opacity-40" />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <Link href={`/wardrobe/${m.item.id}`} className="truncate text-[13.5px] font-medium hover:underline">
                          {m.item.name}
                        </Link>
                        <span className="shrink-0 text-[12px] font-semibold tabular-nums">{m.score}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{m.reason}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-6 md:p-7">
          <ItemEditor item={item} />
        </div>
      </div>
    </div>
  );
}
