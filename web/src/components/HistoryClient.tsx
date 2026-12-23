"use client";

import Link from "next/link";
import { useState } from "react";
import { ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { OutfitBoard } from "@/components/OutfitBoard";
import { EmptyState, Notice, ScoreDial, buttonClass } from "@/components/ui";
import { cn, del, formatDate, patchJson } from "@/lib/client";
import type { HistoryEntry } from "@/lib/repo";

export function HistoryClient({ initialHistory }: { initialHistory: HistoryEntry[] }) {
  const [history, setHistory] = useState(initialHistory);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function rate(entry: HistoryEntry, rating: 1 | -1) {
    setBusy(`rate-${entry.id}`);
    setMessage(null);
    try {
      const next = entry.feedback?.rating === rating ? 0 : rating;
      await patchJson(`/api/outfits/${entry.outfit.id}`, { rating: next });
      setHistory((prev) => prev.map((h) => (h.id === entry.id ? { ...h, feedback: next === 0 ? null : { rating: next, note: "" } } : h)));
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not save feedback." });
    } finally {
      setBusy(null);
    }
  }

  async function remove(entry: HistoryEntry) {
    setBusy(`del-${entry.id}`);
    setMessage(null);
    try {
      await del(`/api/history?id=${encodeURIComponent(entry.id)}`);
      setHistory((prev) => prev.filter((h) => h.id !== entry.id));
      setMessage({ tone: "success", text: "Removed from your history. Item wear counts stay as they are." });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not remove this entry." });
    } finally {
      setBusy(null);
    }
  }

  if (history.length === 0) {
    return (
      <EmptyState
        title="No outfits logged yet"
        action={
          <Link href="/outfits/generate" className={buttonClass("primary", "lg")}>
            Find today&apos;s outfit
          </Link>
        }
      >
        When you wear a look, open it and press “Mark as worn”. It appears here with your feedback, and FiTLY stops repeating it too soon.
      </EmptyState>
    );
  }

  let lastMonth = "";
  return (
    <div className="space-y-8">
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      <ul className="space-y-10">
        {history.map((entry) => {
          const month = formatDate(entry.worn_on, { month: "long", year: "numeric" });
          const showMonth = month !== lastMonth;
          lastMonth = month;
          return (
            <li key={entry.id}>
              {showMonth ? <h2 className="mb-4 border-b border-ink/70 pb-2 text-[11px] font-medium uppercase tracking-[0.2em] text-muted">{month}</h2> : null}
              <div className="grid gap-5 sm:grid-cols-[92px_120px_1fr] sm:gap-6">
                <div>
                  <p className="font-display text-[2.2rem] leading-none">{formatDate(entry.worn_on, { day: "numeric" })}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-muted">{formatDate(entry.worn_on, { weekday: "short" })}</p>
                </div>
                <Link href={`/outfits/${entry.outfit.id}`} className="block w-[120px]">
                  <OutfitBoard items={entry.outfit.items} compact />
                </Link>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/outfits/${entry.outfit.id}`} className="font-display text-[1.55rem] leading-none hover:underline">
                      {entry.outfit.name}
                    </Link>
                    <ScoreDial score={entry.outfit.score} size={38} />
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                    {entry.outfit.items.map((i) => i.name).join(" · ")}
                  </p>
                  {entry.notes ? <p className="mt-1.5 text-[12.5px] italic text-muted">“{entry.notes}”</p> : null}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => rate(entry, 1)}
                      disabled={busy !== null}
                      aria-pressed={entry.feedback?.rating === 1}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[12px] transition-colors disabled:opacity-50",
                        entry.feedback?.rating === 1 ? "border-forest bg-ink text-paper" : "border-ink/20 hover:border-ink",
                      )}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> Loved it
                    </button>
                    <button
                      type="button"
                      onClick={() => rate(entry, -1)}
                      disabled={busy !== null}
                      aria-pressed={entry.feedback?.rating === -1}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[12px] transition-colors disabled:opacity-50",
                        entry.feedback?.rating === -1 ? "border-accent bg-ink text-white" : "border-ink/20 hover:border-ink",
                      )}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" /> Not for me
                    </button>
                    <span className="flex-1" />
                    <button type="button" onClick={() => remove(entry)} disabled={busy !== null} className="inline-flex items-center gap-1.5 text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-danger disabled:opacity-50">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
