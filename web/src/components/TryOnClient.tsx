"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Camera, Image as ImageIcon, Sparkles } from "lucide-react";
import { MODEL_PRESETS } from "@/lib/catalog";
import { api, cn, formatDate, postJson } from "@/lib/client";
import type { Outfit } from "@/lib/types";
import { OutfitBoard } from "@/components/OutfitBoard";
import { Badge, Button, EmptyState, Field, Notice, SectionLabel, Select, Skeleton, buttonClass } from "@/components/ui";

type Generation = {
  id: string;
  outfitId: string | null;
  outfitName: string | null;
  status: string;
  provider: string;
  model: string;
  preset: Record<string, string>;
  imageUrl: string | null;
  error: string;
  createdAt: string;
};

type Preset = { gender: string; body: string; pose: string; background: string };

const PRESET_FIELDS: { key: keyof Preset; label: string }[] = [
  { key: "gender", label: "Model" },
  { key: "body", label: "Build" },
  { key: "pose", label: "Pose" },
  { key: "background", label: "Setting" },
];

function label(v: string): string {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

export function TryOnClient({
  outfits,
  aiStatus,
  preselectedOutfitId,
}: {
  outfits: Outfit[];
  aiStatus: { configured: boolean; serviceReachable: boolean; imageModel: string };
  preselectedOutfitId?: string;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (preselectedOutfitId && outfits.some((o) => o.id === preselectedOutfitId)) return preselectedOutfitId;
    return outfits[0]?.id ?? "";
  });
  const [preset, setPreset] = useState<Preset>({ gender: "woman", body: "average", pose: "relaxed standing", background: "warm studio" });
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selected = useMemo(() => outfits.find((o) => o.id === selectedId) ?? null, [outfits, selectedId]);
  const active = useMemo(() => generations.find((g) => g.id === activeId) ?? generations.find((g) => g.status === "done") ?? null, [generations, activeId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ generations: Generation[] }>("/api/tryon");
        if (!cancelled) setGenerations(data.generations);
      } catch {
        // history is optional; the generator still works
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function generate() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await postJson<{ generation: Generation }>("/api/tryon", { outfitId: selected.id, preset });
      setGenerations((prev) => [res.generation, ...prev]);
      setActiveId(res.generation.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the preview.");
    } finally {
      setBusy(false);
    }
  }

  if (outfits.length === 0) {
    return (
      <EmptyState
        title="No outfits ready for try-on"
        action={
          <Link href="/outfits/generate" className={buttonClass("primary", "lg")}>
            Generate an outfit
          </Link>
        }
      >
        Build or save an outfit with at least one clothing photo first. Mode A works right away; Mode B adds an AI model preview.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Mode A */}
        <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <SectionLabel>Mode A</SectionLabel>
              <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Real clothing composition</h2>
            </div>
            <Badge tone="forest">Always available</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Your actual photos arranged as one look. Designs, patterns and colours stay untouched.
          </p>
          <div className="mt-5">
            <Field label="Outfit" htmlFor="tryon-outfit">
              <Select id="tryon-outfit" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                {outfits.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · {Math.round(o.score)}/100{o.saved ? " · saved" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {selected ? (
            <>
              <div className="mt-5 rounded-[20px] border border-white/60 bg-paper/60 p-4">
                <OutfitBoard items={selected.items} />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px] text-muted">
                  {selected.items.length} real item{selected.items.length === 1 ? "" : "s"} · {selected.style ? selected.style.replace(/-/g, " ") : "personal style"}
                </p>
                <Link href={`/outfits/${selected.id}`} className="text-[12px] font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                  Open outfit details
                </Link>
              </div>
            </>
          ) : null}
        </section>

        {/* Mode B */}
        <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <SectionLabel>Mode B</SectionLabel>
              <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Virtual model</h2>
            </div>
            <Badge tone={aiStatus.configured ? "accent" : "outline"}>{aiStatus.configured ? `AI · ${aiStatus.imageModel}` : "Needs Gemini"}</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Generates a model wearing your selected outfit. Previews are AI-generated and clearly labelled — they are not photographs.
          </p>

          {!aiStatus.configured ? (
            <Notice tone="warn" className="mt-5">
              <span className="font-medium">Virtual model generation is not connected.</span> It needs a Gemini API key with access to an image model (
              <code className="text-[11.5px]">GEMINI_API_KEY</code> on the Python AI service, model <code className="text-[11.5px]">{aiStatus.imageModel}</code>). Mode A above
              still shows your real clothes combined; no preview is faked.
            </Notice>
          ) : null}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {PRESET_FIELDS.map((f) => (
              <Field key={f.key} label={f.label} htmlFor={`preset-${f.key}`}>
                <Select
                  id={`preset-${f.key}`}
                  value={preset[f.key]}
                  onChange={(e) => setPreset((p) => ({ ...p, [f.key]: e.target.value }))}
                  disabled={busy}
                >
                  {MODEL_PRESETS[f.key].map((v) => (
                    <option key={v} value={v}>
                      {label(v)}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={generate} loading={busy} disabled={!selected || !aiStatus.configured || !aiStatus.serviceReachable}>
              {busy ? "Generating preview…" : "Generate AI preview"}
            </Button>
            {busy ? <span className="text-[12px] text-muted">This can take up to a minute.</span> : null}
          </div>
          {error ? <Notice tone="error" className="mt-4">{error}</Notice> : null}

          <div className="mt-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Latest preview</p>
            {active?.imageUrl ? (
              <figure className="mt-3">
                <div className="relative overflow-hidden rounded-[20px] border border-white/60 bg-paper-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={active.imageUrl} alt={`AI-generated preview: ${active.outfitName ?? "outfit"}`} className="w-full object-cover" />
                  <span className="absolute left-3 top-3 rounded-[2px] bg-ink/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-paper">
                    AI-generated preview
                  </span>
                </div>
                <figcaption className="mt-2 text-[11.5px] leading-relaxed text-muted">
                  {active.outfitName ?? "Outfit"} · {active.preset.gender}, {active.preset.body} build, {active.preset.pose}, {active.preset.background}. Colours and garment
                  details are an approximation of your real clothes.
                </figcaption>
              </figure>
            ) : (
              <div className="mt-3 flex aspect-[4/5] flex-col items-center justify-center rounded-2xl border border-dashed border-ink/20 bg-paper/40 px-6 text-center">
                <ImageIcon className="h-7 w-7 text-muted/60" strokeWidth={1.4} />
                <p className="mt-3 max-w-[230px] text-[12.5px] leading-relaxed text-muted">
                  {aiStatus.configured ? "Choose a preset and generate your first AI model preview." : "Model previews appear here when Gemini image generation is configured."}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Gallery */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <SectionLabel>Your try-on history</SectionLabel>
            <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Saved previews</h2>
          </div>
          <p className="hidden text-[12px] text-muted sm:block">Private to your account · AI-generated</p>
        </div>
        {loadingHistory ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Skeleton className="aspect-[4/5]" />
            <Skeleton className="aspect-[4/5]" />
          </div>
        ) : generations.length === 0 ? (
          <p className="rounded-[26px] border border-white/70 bg-card shadow-soft p-5 text-[13px] text-muted">No AI previews yet. Mode A needs nothing extra; Mode B previews will collect here.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {generations.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => g.imageUrl && setActiveId(g.id)}
                  className={cn("group block w-full text-left", !g.imageUrl && "cursor-default")}
                  disabled={!g.imageUrl}
                >
                  <div className={cn("relative aspect-[4/5] overflow-hidden rounded-xl border bg-paper-2", active?.id === g.id ? "border-ink" : "border-line")}>
                    {g.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={g.imageUrl} alt={`AI-generated preview: ${g.outfitName ?? "outfit"}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                    ) : (
                      <span className="flex h-full w-full flex-col items-center justify-center px-3 text-center text-[11px] text-muted">
                        <Camera className="mb-1.5 h-5 w-5 opacity-50" />
                        {g.status === "failed" ? g.error || "Generation failed" : "Pending"}
                      </span>
                    )}
                    {g.imageUrl ? <span className="absolute left-2 top-2 rounded-[2px] bg-ink/85 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-paper">AI</span> : null}
                  </div>
                  <p className="mt-1.5 truncate text-[12px] font-medium">{g.outfitName ?? "Outfit"}</p>
                  <p className="text-[11px] text-muted">{formatDate(g.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        AI previews are impressions, not photographs. Your real clothes stay as they are in Mode A, and FiTLY always marks generated images.
      </p>
    </div>
  );
}
