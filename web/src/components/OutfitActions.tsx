"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bookmark, BookmarkCheck, CalendarCheck, Share2, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { del, patchJson, postJson, todayIso } from "@/lib/client";
import { Button, Input, Notice, TextArea, buttonClass } from "@/components/ui";

type Feedback = { rating: number; note: string } | null;

export function OutfitActions({
  outfitId,
  saved: savedInitial,
  initialFeedback,
}: {
  outfitId: string;
  saved: boolean;
  initialFeedback: Feedback;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(savedInitial);
  const [feedback, setFeedback] = useState<Feedback>(initialFeedback ? { rating: initialFeedback.rating, note: initialFeedback.note } : null);
  const [note, setNote] = useState("");
  const [wornOn, setWornOn] = useState(todayIso());
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function toggleSaved() {
    setBusy("save");
    setMessage(null);
    try {
      const res = await patchJson<{ outfit: { saved: boolean } }>(`/api/outfits/${outfitId}`, { saved: !saved });
      setSaved(res.outfit.saved);
      setMessage({ tone: "success", text: res.outfit.saved ? "Saved to your outfits." : "Removed from saved outfits." });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not update saved state." });
    } finally {
      setBusy(null);
    }
  }

  async function rate(rating: 1 | -1) {
    setBusy("rate");
    setMessage(null);
    try {
      const nextRating = feedback?.rating === rating ? 0 : rating;
      const res = await patchJson<{ feedback: Feedback }>(`/api/outfits/${outfitId}`, { rating: nextRating, feedbackNote: note.trim() || undefined });
      setFeedback(res.feedback ? { rating: res.feedback.rating, note: res.feedback.note } : null);
      setMessage({ tone: "success", text: nextRating === 0 ? "Feedback cleared." : "Feedback saved. FiTLY uses it to tune future outfits." });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not save feedback." });
    } finally {
      setBusy(null);
    }
  }

  async function markWorn() {
    setBusy("wear");
    setMessage(null);
    try {
      const res = await postJson<{ wornOn: string }>(`/api/outfits/${outfitId}`, { wornOn });
      setMessage({ tone: "success", text: `Logged as worn on ${res.wornOn}. Wear counts are updated and it counts as worn for the calendar.` });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not log this outfit." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await del(`/api/outfits/${outfitId}`);
      router.push("/saved");
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not delete this outfit." });
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={toggleSaved} loading={busy === "save"} variant={saved ? "secondary" : "primary"}>
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          {saved ? "Saved" : "Save outfit"}
        </Button>
        <Button variant="secondary" onClick={markWorn} loading={busy === "wear"}>
          <CalendarCheck className="h-4 w-4" /> Mark as worn
        </Button>
        <Link href={`/community?share=${outfitId}`} className={buttonClass("secondary", "md")}>
          <Share2 className="h-4 w-4" /> Share to Style Wall
        </Link>
      </div>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <div className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Rate this look</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">FiTLY learns from your feedback and shifts future style and colour choices.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant={feedback?.rating === 1 ? "accent" : "secondary"} size="sm" onClick={() => rate(1)} disabled={busy === "rate"} aria-pressed={feedback?.rating === 1}>
            <ThumbsUp className="h-3.5 w-3.5" /> Love it
          </Button>
          <Button variant={feedback?.rating === -1 ? "accent" : "secondary"} size="sm" onClick={() => rate(-1)} disabled={busy === "rate"} aria-pressed={feedback?.rating === -1}>
            <ThumbsDown className="h-3.5 w-3.5" /> Not for me
          </Button>
        </div>
        <TextArea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Optional note — e.g. “great colours, too warm for me”" className="mt-3 min-h-[72px] text-[13px]" />
        {feedback?.rating ? (
          <p className="mt-2 text-[12px] text-muted">
            Current rating: {feedback.rating === 1 ? "Positive" : "Negative"}
            {feedback.note ? ` — “${feedback.note}”` : ""}
          </p>
        ) : null}
      </div>

      <div className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Log a wear date</p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <Input type="date" value={wornOn} max={todayIso()} onChange={(e) => setWornOn(e.target.value)} className="h-9 w-[160px] text-xs" aria-label="Wear date" />
          <Button variant="ghost" size="sm" className="border border-ink/15" onClick={markWorn} disabled={busy === "wear"}>
            Log for this day
          </Button>
        </div>
        <p className="mt-2 text-[12px] text-muted">History feeds the “avoid repeats” rule and your wardrobe usage stats.</p>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[12px] text-muted">Remove this generated look from your account.</span>
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <Button variant="danger" size="sm" onClick={remove} loading={busy === "delete"}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-danger">
            <Trash2 className="h-3.5 w-3.5" /> Delete outfit
          </button>
        )}
      </div>
    </div>
  );
}
