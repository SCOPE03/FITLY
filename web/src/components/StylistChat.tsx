"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Send, Sparkles, Trash2 } from "lucide-react";
import { OutfitCard } from "@/components/OutfitCard";
import { Badge, Button, Notice, SectionLabel, Spinner, buttonClass } from "@/components/ui";
import { cn, del, postJson } from "@/lib/client";
import type { Outfit } from "@/lib/types";

type StoredOutfit = { id?: string; name: string; item_ids: string[]; score?: number };
type StoredMessage = { id: string; role: "user" | "assistant"; content: string; outfits: StoredOutfit[]; meta: Record<string, unknown>; created_at: string };
type ChatMessage = StoredMessage & { fullOutfits?: Outfit[]; engine?: string; notice?: string };

type StylistResponse = {
  userMessage: { id: string; content: string; created_at: string };
  message: { id: string; role: "assistant"; content: string; created_at: string };
  outfits: Outfit[];
  engine: "gemini" | "rules";
  notice?: string;
};

const SUGGESTIONS = [
  "What should I wear today?",
  "Give me a clean streetwear outfit",
  "Make an outfit using my black jacket",
  "What matches my white sneakers?",
  "Give me five winter outfits",
  "I need an outfit for a formal event",
  "Make me look more elegant",
  "Give me something different from my usual style",
];

export function StylistChat({
  initialMessages,
  itemCount,
  aiConfigured,
  chatModel,
}: {
  initialMessages: StoredMessage[];
  itemCount: number;
  aiConfigured: boolean;
  chatModel: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(
    initialMessages.map((m) => ({
      ...m,
      engine: typeof m.meta.engine === "string" ? m.meta.engine : undefined,
      notice: typeof m.meta.notice === "string" ? m.meta.notice : undefined,
    })),
  );
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setError("");
    setInput("");
    setSending(true);
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: message,
      outfits: [],
      meta: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const res = await postJson<StylistResponse>("/api/stylist", { message });
      setMessages((prev) => [
        ...prev,
        {
          id: res.message.id,
          role: "assistant",
          content: res.message.content,
          outfits: res.outfits.map((o) => ({ id: o.id, name: o.name, item_ids: o.item_ids, score: o.score })),
          meta: { engine: res.engine },
          created_at: res.message.created_at,
          fullOutfits: res.outfits,
          engine: res.engine,
          notice: res.notice,
        },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The stylist could not answer. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setInput(message);
    } finally {
      setSending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  async function clearChat() {
    try {
      await del("/api/stylist");
      setMessages([]);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not clear the conversation.");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
          <Badge tone={aiConfigured ? "forest" : "gold"}>{aiConfigured ? "Gemini connected" : "Rule-based stylist"}</Badge>
          <span>
            {aiConfigured
              ? `Conversation runs on ${chatModel}. Every suggested item is checked against your wardrobe before it is shown.`
              : "Gemini is not configured, so replies come from FiTLY's transparent rule-based engine — real outfits, real scores, no invented clothes."}
          </span>
        </div>
        {messages.length > 0 ? (
          <button type="button" onClick={clearChat} className="inline-flex items-center gap-1.5 text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
            <Trash2 className="h-3.5 w-3.5" /> Clear conversation
          </button>
        ) : null}
      </div>

      {itemCount === 0 ? (
        <Notice tone="warn">
          Your wardrobe is empty.{" "}
          <Link href="/wardrobe/new" className="font-medium underline decoration-line underline-offset-4">
            Upload a few pieces
          </Link>{" "}
          and the stylist can start building real outfits.
        </Notice>
      ) : null}

      {!aiConfigured ? (
        <Notice tone="info">
          <span className="font-medium">Why rule-based?</span> The Python AI service is running without a <code className="text-[11.5px]">GEMINI_API_KEY</code>. FiTLY never fakes AI output:
          it uses its scoring engine and says so. The same question will use Gemini automatically once the key is set.
        </Notice>
      ) : null}

      {messages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/20 bg-card/50 px-6 py-10">
          <div className="mx-auto max-w-xl text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 bg-card">
              <Sparkles className="h-5 w-5 text-danger" strokeWidth={1.6} />
            </span>
            <h2 className="mt-4 font-display text-[2rem] leading-none">Ask your stylist anything</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              FiTLY searches your {itemCount} item{itemCount === 1 ? "" : "s"}, checks the weather and your preferences, and builds complete outfits from what you own.
            </p>
          </div>
          <div className="mx-auto mt-7 flex max-w-2xl flex-wrap justify-center gap-2">
            {SUGGESTIONS.slice(0, 6).map((s) => (
              <button key={s} type="button" onClick={() => send(s)} disabled={sending || itemCount === 0} className="rounded-full border border-ink/20 bg-card px-3.5 py-1.5 text-[12px] transition-colors hover:border-ink disabled:opacity-50">
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {messages.map((m) => (
            <div key={m.id} className={cn(m.role === "user" ? "flex justify-end" : "block")}>
              {m.role === "user" ? (
                <div className="max-w-[85%] rounded-2xl bg-ink px-4 py-3 text-[14px] leading-relaxed text-paper">{m.content}</div>
              ) : (
                <div className="max-w-full">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <SectionLabel className="text-ink">FiTLY</SectionLabel>
                    <Badge tone={m.engine === "gemini" ? "forest" : "gold"}>{m.engine === "gemini" ? "Gemini" : "Rule-based"}</Badge>
                  </div>
                  <div className="max-w-3xl whitespace-pre-line text-[14.5px] leading-[1.7] text-ink">{m.content}</div>
                  {m.notice ? <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">{m.notice}</p> : null}
                  {m.fullOutfits && m.fullOutfits.length > 0 ? (
                    <div className="mt-5 grid gap-5 md:grid-cols-2">
                      {m.fullOutfits.map((o) => (
                        <OutfitCard key={o.id} outfit={o} />
                      ))}
                    </div>
                  ) : m.outfits.length > 0 ? (
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {m.outfits.map((o) => (
                        <li key={o.id ?? o.name}>
                          {o.id ? (
                            <Link href={`/outfits/${o.id}`} className={buttonClass("secondary", "sm")}>
                              {o.name} {o.score ? `· ${Math.round(o.score)}` : ""} <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <span className="rounded-xl border border-line px-2.5 py-1 text-xs">{o.name}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              )}
            </div>
          ))}
          {sending ? (
            <div className="flex items-center gap-3 text-[13px] text-muted">
              <Spinner className="h-4 w-4" /> FiTLY is checking your wardrobe…
            </div>
          ) : null}
        </div>
      )}

      <div ref={endRef} />

      {error ? <Notice tone="error">{error}</Notice> : null}

      <form onSubmit={onSubmit} className="sticky bottom-4 z-10 rounded-[26px] border border-white/70 bg-card shadow-soft p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            maxLength={1000}
            placeholder={itemCount === 0 ? "Add clothes first, then ask me…" : "Ask for an outfit, an occasion, a piece to build around…"}
            className="max-h-36 min-h-[44px] flex-1 resize-y rounded-xl border border-transparent bg-transparent px-3 py-2.5 text-[14px] leading-relaxed placeholder:text-muted/60 focus:border-ink/20 focus:outline-none"
            aria-label="Message the stylist"
            disabled={sending}
          />
          <Button type="submit" variant="primary" size="md" loading={sending} disabled={!input.trim() || itemCount === 0} aria-label="Send message">
            {sending ? null : <Send className="h-4 w-4" />}
            Send
          </Button>
        </div>
        {messages.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5 px-1">
            {["What should I wear today?", "Something different from my usual style", "Five winter outfits"].map((s) => (
              <button key={s} type="button" onClick={() => send(s)} disabled={sending || itemCount === 0} className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-ink hover:text-ink disabled:opacity-50">
                {s}
              </button>
            ))}
          </div>
        ) : null}
      </form>
    </div>
  );
}
