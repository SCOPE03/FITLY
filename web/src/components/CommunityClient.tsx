"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Heart, MessageCircle, Send, Share2, Trash2, X } from "lucide-react";
import type { CommunityComment, CommunityPost, CommunityTargetType } from "@/lib/types";
import { OCCASION_MAP, OCCASIONS, STYLES, STYLE_MAP } from "@/lib/catalog";
import { api, cn, del, postJson } from "@/lib/client";
import { Button, EmptyState, Field, Notice, Select, TextArea } from "@/components/ui";
import { OutfitBoard } from "@/components/OutfitBoard";

export type OutfitOption = { id: string; name: string; score: number; item_count: number; saved: boolean };

type Message = { tone: "success" | "error" | "info"; text: string };

const REPORT_REASONS = [
  { id: "spam", label: "Spam" },
  { id: "harassment", label: "Harassment or hate" },
  { id: "unsafe", label: "Unsafe content" },
  { id: "stolen", label: "Stolen photos" },
  { id: "other", label: "Other" },
] as const;

type ReportTarget = { type: CommunityTargetType; postId: string; commentId?: string };

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "F";
}

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const seconds = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Shared looks use the community image route, never the private wardrobe image route. */
function communityImage(item: { id: string }, variant: "thumb" | "full"): string {
  return `/api/community/image/${item.id}?v=${variant}`;
}

function ReasonBox({ busy, onPick, onCancel }: { busy: boolean; onPick: (reason: string) => void; onCancel: () => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-[20px] border border-white/60 bg-paper/50 p-2.5">
      <span className="px-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Report as</span>
      {REPORT_REASONS.map((r) => (
        <button
          key={r.id}
          type="button"
          disabled={busy}
          onClick={() => onPick(r.id)}
          className="rounded-full border border-ink/8 bg-card/80 px-3 py-1.5 text-[11px] font-medium transition-colors hover:border-ink/25 hover:bg-paper disabled:opacity-50"
        >
          {r.label}
        </button>
      ))}
      <button type="button" onClick={onCancel} className="ml-auto px-2 text-[11px] text-muted underline underline-offset-2 hover:text-ink">
        Cancel
      </button>
    </div>
  );
}

export function CommunityClient({
  initialPosts,
  outfits,
  initialShareId = "",
}: {
  initialPosts: CommunityPost[];
  outfits: OutfitOption[];
  initialShareId?: string;
}) {
  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [loading, setLoading] = useState(false);
  const [composerOpen, setComposerOpen] = useState(Boolean(initialShareId));
  const [outfitId, setOutfitId] = useState(initialShareId);
  const [caption, setCaption] = useState("");
  const [style, setStyle] = useState("");
  const [occasion, setOccasion] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [busyPost, setBusyPost] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [report, setReport] = useState<ReportTarget | null>(null);

  const selectedOutfit = useMemo(() => outfits.find((o) => o.id === outfitId), [outfitId, outfits]);

  function clearMessage() {
    setMessage(null);
  }

  async function switchTab(next: "all" | "mine") {
    if (next === tab || loading) return;
    setLoading(true);
    clearMessage();
    setPosts([]);
    try {
      const data = await api<{ posts: CommunityPost[] }>(next === "mine" ? "/api/community?mine=1" : "/api/community");
      setPosts(data.posts);
      setTab(next);
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not load the Style Wall." });
    } finally {
      setLoading(false);
    }
  }

  async function publish() {
    if (!outfitId) {
      setMessage({ tone: "error", text: "Choose an outfit to share first." });
      return;
    }
    setPublishing(true);
    clearMessage();
    try {
      const res = await postJson<{ post: CommunityPost; updated: boolean }>("/api/community", {
        outfitId,
        caption: caption.trim(),
        style,
        occasion,
      });
      setPosts((prev) => [res.post, ...prev.filter((p) => p.id !== res.post.id)]);
      setMessage({
        tone: "success",
        text: res.updated ? "Your shared look is updated." : "Your look is live on the Style Wall.",
      });
      setComposerOpen(false);
      setCaption("");
      setStyle("");
      setOccasion("");
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not share this look." });
    } finally {
      setPublishing(false);
    }
  }

  async function toggleLike(post: CommunityPost) {
    setBusyPost(`like:${post.id}`);
    try {
      const res = await postJson<{ liked: boolean; like_count: number }>(`/api/community/${post.id}/like`, {});
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, liked: res.liked, like_count: res.like_count } : p)));
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not update your like." });
    } finally {
      setBusyPost(null);
    }
  }

  async function toggleComments(post: CommunityPost) {
    const next = !openComments[post.id];
    setOpenComments((prev) => ({ ...prev, [post.id]: next }));
    if (next && comments[post.id] === undefined) {
      try {
        const data = await api<{ comments: CommunityComment[] }>(`/api/community/${post.id}/comments`);
        setComments((prev) => ({ ...prev, [post.id]: data.comments }));
      } catch (e) {
        setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not load comments." });
      }
    }
  }

  async function submitComment(post: CommunityPost) {
    const body = (commentDraft[post.id] ?? "").trim();
    if (!body) return;
    setBusyPost(`comment:${post.id}`);
    try {
      const res = await postJson<{ comment: CommunityComment }>(`/api/community/${post.id}/comments`, { body });
      setComments((prev) => ({ ...prev, [post.id]: [...(prev[post.id] ?? []), res.comment] }));
      setCommentDraft((prev) => ({ ...prev, [post.id]: "" }));
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, comment_count: p.comment_count + 1 } : p)));
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not post your comment." });
    } finally {
      setBusyPost(null);
    }
  }

  async function removeComment(post: CommunityPost, commentId: string) {
    try {
      await api(`/api/community/${post.id}/comments?commentId=${encodeURIComponent(commentId)}`, { method: "DELETE" });
      setComments((prev) => ({ ...prev, [post.id]: (prev[post.id] ?? []).filter((c) => c.id !== commentId) }));
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p)));
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not delete the comment." });
    }
  }

  async function removePost(post: CommunityPost) {
    setBusyPost(`delete:${post.id}`);
    try {
      await del(`/api/community/${post.id}`);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      setConfirmDelete(null);
      clearMessage();
      setMessage({ tone: "success", text: "Your look was removed from the Style Wall." });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not remove this look." });
    } finally {
      setBusyPost(null);
    }
  }

  /** Removes a post or comment from this member's screen after a hide or report. */
  function dropLocally(target: ReportTarget) {
    if (target.type === "post") {
      setPosts((prev) => prev.filter((p) => p.id !== target.postId));
      return;
    }
    setPosts((prev) => prev.map((p) => (p.id === target.postId ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p)));
    setComments((prev) => ({ ...prev, [target.postId]: (prev[target.postId] ?? []).filter((c) => c.id !== target.commentId) }));
  }

  async function hideContent(type: CommunityTargetType, postId: string, targetId: string) {
    setBusyPost(`hide:${targetId}`);
    try {
      await postJson("/api/community/hide", { targetType: type, targetId, hide: true });
      dropLocally({ type, postId, commentId: type === "comment" ? targetId : undefined });
      setMessage({ tone: "info", text: type === "post" ? "Hidden from your feed. Other members can still see it." : "Comment hidden from your view." });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not hide this." });
    } finally {
      setBusyPost(null);
    }
  }

  async function sendReport(reason: string) {
    const target = report;
    if (!target) return;
    const targetId = target.type === "post" ? target.postId : target.commentId ?? "";
    setBusyPost(`report:${targetId}`);
    try {
      const res = await postJson<{ reported: boolean; hidden: boolean }>("/api/community/reports", {
        targetType: target.type,
        targetId,
        reason,
      });
      // Hide from the reporter's own view (idempotent; no-op if already auto-hidden).
      await postJson("/api/community/hide", { targetType: target.type, targetId, hide: true }).catch(() => null);
      dropLocally(target);
      setReport(null);
      setMessage({
        tone: "success",
        text: res.hidden
          ? "Reported. It is now hidden for everyone while it is reviewed."
          : "Reported. It is hidden from your feed while it is reviewed. Three reports hide it for everyone.",
      });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not send the report." });
    } finally {
      setBusyPost(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6 border-b border-ink/10" role="tablist" aria-label="Style Wall filter">
          {(["all", "mine"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => switchTab(key)}
              className={cn(
                "relative -mb-px pb-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] transition-colors",
                tab === key ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-ink" : "text-muted hover:text-ink",
              )}
            >
              {key === "all" ? "All looks" : "My shares"}
            </button>
          ))}
        </div>
        <Button
          variant={composerOpen ? "secondary" : "primary"}
          size="sm"
          onClick={() => {
            setComposerOpen((v) => !v);
            clearMessage();
          }}
          aria-expanded={composerOpen}
        >
          {composerOpen ? <X className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
          {composerOpen ? "Close" : "Share a look"}
        </Button>
      </div>

      {message ? (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Notice tone={message.tone} className="flex-1">
            {message.text}
          </Notice>
        </div>
      ) : null}

      {composerOpen ? (
        <section className="mb-8 shadow-soft rounded-[26px] border border-white/70 bg-card p-5 sm:p-6">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted">Share a look</p>
          <h2 className="mt-2 font-display text-[1.7rem] uppercase leading-[0.94] tracking-[-0.03em]">Put one of your outfits on the wall.</h2>
          {outfits.length === 0 ? (
            <Notice tone="info" className="mt-5">
              You have no outfits to share yet.{" "}
              <Link href="/outfits/generate" className="font-semibold underline underline-offset-2">
                Generate your first outfit
              </Link>
              , then come back and share it.
            </Notice>
          ) : (
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="space-y-4">
                <Field label="Outfit" hint="Only the clothes in it become visible" htmlFor="share-outfit">
                  <Select id="share-outfit" value={outfitId} onChange={(e) => setOutfitId(e.target.value)} disabled={publishing}>
                    <option value="">Choose an outfit</option>
                    {outfits.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} · {Math.round(o.score)}/100{o.saved ? " · saved" : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Caption" hint={`${caption.length}/280`} htmlFor="share-caption">
                  <TextArea
                    id="share-caption"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={280}
                    disabled={publishing}
                    placeholder="How would you wear it? Where would you take it?"
                    className="min-h-[92px] text-[13.5px]"
                  />
                </Field>
                {selectedOutfit ? (
                  <p className="text-[12px] leading-relaxed text-muted">
                    Sharing “{selectedOutfit.name}” — {selectedOutfit.item_count} piece{selectedOutfit.item_count === 1 ? "" : "s"}. Other signed-in
                    members see your first name only, the photos of those pieces and your caption. If you delete one of these pieces later, the
                    shared look is removed.
                  </p>
                ) : null}
              </div>
              <div className="space-y-4">
                <Field label="Style tag" hint="Optional" htmlFor="share-style">
                  <Select id="share-style" value={style} onChange={(e) => setStyle(e.target.value)} disabled={publishing}>
                    <option value="">Use the outfit&apos;s style</option>
                    {STYLES.filter((s) => s.id !== "custom").map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Occasion tag" hint="Optional" htmlFor="share-occasion">
                  <Select id="share-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} disabled={publishing}>
                    <option value="">Use the outfit&apos;s occasion</option>
                    {OCCASIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button onClick={publish} loading={publishing} disabled={!outfitId}>
                    <Share2 className="h-3.5 w-3.5" /> Publish to Style Wall
                  </Button>
                  <Button variant="ghost" onClick={() => setComposerOpen(false)} disabled={publishing}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-[420px] animate-pulse rounded-[26px] border border-white/70 bg-card" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title={tab === "mine" ? "No shared looks yet" : "The wall is waiting for its first look"}
          action={
            <Button onClick={() => setComposerOpen(true)} disabled={outfits.length === 0}>
              <Share2 className="h-3.5 w-3.5" /> Share a look
            </Button>
          }
        >
          {tab === "mine"
            ? "Share any outfit from its page, and your posts will gather here."
            : "Share an outfit made from your own clothes. Other members can like it and leave a comment."}
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <article key={post.id} className="shadow-soft rounded-[26px] border border-white/70 bg-card p-4 sm:p-5">
              <header className="mb-3.5 flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ink/15 bg-paper font-mono text-[10px] font-bold">
                  {initials(post.author.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{post.author.isMe ? `${post.author.name} (you)` : post.author.name}</p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                    {timeAgo(post.created_at)} · {post.items.length} piece{post.items.length === 1 ? "" : "s"}
                  </p>
                </div>
              </header>

              <OutfitBoard items={post.items} compact imageFor={communityImage} />
              {post.items.length > 4 ? (
                <p className="mt-2 px-0.5 text-[11.5px] text-muted">+{post.items.length - 4} more piece{post.items.length - 4 === 1 ? "" : "s"} in this look</p>
              ) : null}
              <p className="mt-2.5 px-0.5 text-[12px] leading-relaxed text-muted">{post.items.map((i) => i.name).join(" · ")}</p>

              {post.caption ? <p className="mt-3 px-0.5 text-[14px] leading-relaxed">{post.caption}</p> : null}

              {post.style || post.occasion ? (
                <div className="mt-3 flex flex-wrap gap-1.5 px-0.5">
                  {post.style ? (
                    <span className="rounded-md bg-paper px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-muted">
                      {STYLE_MAP[post.style] ?? post.style}
                    </span>
                  ) : null}
                  {post.occasion ? (
                    <span className="rounded-md bg-paper px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-muted">
                      {OCCASION_MAP[post.occasion]?.label ?? post.occasion}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {report?.type === "post" && report.postId === post.id ? (
                <ReasonBox busy={busyPost !== null} onPick={sendReport} onCancel={() => setReport(null)} />
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3">
                <button
                  type="button"
                  onClick={() => toggleLike(post)}
                  disabled={busyPost === `like:${post.id}`}
                  aria-pressed={post.liked}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] transition-colors disabled:opacity-50",
                    post.liked ? "border-ink bg-ink text-white" : "border-ink/15 text-ink hover:border-ink",
                  )}
                >
                  <Heart className="h-3.5 w-3.5" fill={post.liked ? "currentColor" : "none"} strokeWidth={1.9} />
                  {post.liked ? "Liked" : "Like"}
                  {post.like_count > 0 ? post.like_count : ""}
                </button>
                <button
                  type="button"
                  onClick={() => toggleComments(post)}
                  aria-expanded={!!openComments[post.id]}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] transition-colors",
                    openComments[post.id] ? "border-ink bg-paper text-ink" : "border-ink/15 text-ink hover:border-ink",
                  )}
                >
                  <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.9} />
                  Comments
                  {post.comment_count > 0 ? post.comment_count : ""}
                </button>
                <span className="ml-auto flex items-center gap-3">
                  {post.mine ? (
                    confirmDelete === post.id ? (
                      <span className="flex items-center gap-1.5">
                        <Button variant="danger" size="sm" onClick={() => removePost(post)} loading={busyPost === `delete:${post.id}`}>
                          Remove
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
                          Keep
                        </Button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(post.id)}
                        className="inline-flex items-center gap-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-danger"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => hideContent("post", post.id, post.id)}
                        disabled={busyPost !== null}
                        className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-ink disabled:opacity-50"
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => setReport(report?.type === "post" && report.postId === post.id ? null : { type: "post", postId: post.id })}
                        disabled={busyPost !== null}
                        className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted transition-colors hover:text-ink disabled:opacity-50"
                      >
                        Report
                      </button>
                    </>
                  )}
                </span>
              </div>

              {openComments[post.id] ? (
                <div className="mt-3 rounded-[20px] border border-white/60 bg-paper/50 p-3.5">
                  {comments[post.id] === undefined ? (
                    <p className="text-[12.5px] text-muted">Loading comments…</p>
                  ) : comments[post.id].length === 0 ? (
                    <p className="text-[12.5px] text-muted">No comments yet. Say what you like about this look.</p>
                  ) : (
                    <ul className="space-y-3">
                      {comments[post.id].map((c) => (
                        <li key={c.id} className="text-[13px]">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-ink/15 bg-card font-mono text-[8px] font-bold">
                              {initials(c.author.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11.5px] font-semibold">
                                {c.author.isMe ? "You" : c.author.name}{" "}
                                <span className="font-normal text-muted">· {timeAgo(c.created_at)}</span>
                              </p>
                              <p className="mt-0.5 break-words leading-relaxed">{c.body}</p>
                            </div>
                            <span className="flex shrink-0 items-center gap-2 pt-0.5">
                              {c.mine ? (
                                <button
                                  type="button"
                                  onClick={() => removeComment(post, c.id)}
                                  className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted transition-colors hover:text-danger"
                                >
                                  Delete
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => hideContent("comment", post.id, c.id)}
                                    disabled={busyPost !== null}
                                    className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink disabled:opacity-50"
                                  >
                                    Hide
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReport(report?.type === "comment" && report.commentId === c.id ? null : { type: "comment", postId: post.id, commentId: c.id })
                                    }
                                    disabled={busyPost !== null}
                                    className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink disabled:opacity-50"
                                  >
                                    Report
                                  </button>
                                </>
                              )}
                            </span>
                          </div>
                          {report?.type === "comment" && report.commentId === c.id ? (
                            <ReasonBox busy={busyPost !== null} onPick={sendReport} onCancel={() => setReport(null)} />
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  <form
                    className="mt-3 flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitComment(post);
                    }}
                  >
                    <input
                      value={commentDraft[post.id] ?? ""}
                      onChange={(e) => setCommentDraft((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      maxLength={240}
                      placeholder="Add a comment…"
                      aria-label="Add a comment"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-ink/15 bg-card px-3.5 text-[13px] placeholder:text-muted/60 focus:border-ink focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyPost === `comment:${post.id}` || !(commentDraft[post.id] ?? "").trim()}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-2 disabled:opacity-40"
                      aria-label="Post comment"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

    <p className="mt-8 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Reported content hides after three members report it. Reports are anonymous.</p>
    </div>
  );
}
