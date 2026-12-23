"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Save, Trash2 } from "lucide-react";
import {
  CATEGORIES,
  COLOR_NAMES,
  COLOR_VOCAB,
  FITS,
  MATERIALS,
  PATTERNS,
  SEASONS,
  STYLES,
  categoryLabel,
} from "@/lib/catalog";
import { del, patchJson } from "@/lib/client";
import type { ClothingItem } from "@/lib/types";
import { Button, Chip, Field, Input, Notice, Select, TextArea } from "@/components/ui";

type Draft = {
  name: string;
  category: string;
  color_name: string;
  secondary_colors: string[];
  pattern: string;
  material: string;
  fit: string;
  styles: string[];
  seasons: string[];
  warmth: number;
  formality: number;
  notes: string;
};

function toDraft(item: ClothingItem): Draft {
  return {
    name: item.name,
    category: item.category,
    color_name: item.color_name,
    secondary_colors: item.secondary_colors,
    pattern: item.pattern,
    material: item.material,
    fit: item.fit,
    styles: item.styles,
    seasons: item.seasons,
    warmth: item.warmth,
    formality: item.formality,
    notes: item.notes,
  };
}

const WARMTH_LABELS = ["Very light", "Light", "Medium", "Warm", "Very warm"];
const FORMALITY_LABELS = ["Gym / very casual", "Casual", "Smart casual", "Business", "Black tie"];

export function ItemEditor({ item }: { item: ClothingItem }) {
  const router = useRouter();
  const [base, setBase] = useState(item);
  const [draft, setDraft] = useState<Draft>(toDraft(item));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [favBusy, setFavBusy] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(base));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleList = (key: "styles" | "seasons" | "secondary_colors", value: string) =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((x) => x !== value) : [...d[key], value] }));

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await patchJson<{ item: ClothingItem }>(`/api/items/${item.id}`, draft);
      setBase(res.item);
      setDraft(toDraft(res.item));
      setMessage({ tone: "success", text: "Changes saved. FiTLY will use these details from now on." });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not save changes." });
    } finally {
      setSaving(false);
    }
  }

  async function toggleFavorite() {
    setFavBusy(true);
    try {
      const res = await patchJson<{ item: ClothingItem }>(`/api/items/${item.id}`, { favorite: !base.favorite });
      setBase(res.item);
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not update favourite." });
    } finally {
      setFavBusy(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setMessage(null);
    try {
      await del(`/api/items/${item.id}`);
      router.push("/wardrobe");
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not delete this item." });
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">Correct the details</p>
          <p className="mt-1 text-[13px] text-muted">FiTLY&apos;s analysis is a starting point. Every field is yours to fix.</p>
        </div>
        <Button variant={base.favorite ? "accent" : "secondary"} size="sm" onClick={toggleFavorite} disabled={favBusy}>
          <Heart className="h-3.5 w-3.5" fill={base.favorite ? "currentColor" : "none"} /> {base.favorite ? "Favourite" : "Add to favourites"}
        </Button>
      </div>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="item-name" className="sm:col-span-2">
          <Input id="item-name" value={draft.name} maxLength={80} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Category" htmlFor="item-category">
          <Select id="item-category" value={draft.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Main colour" htmlFor="item-color">
          <Select id="item-color" value={draft.color_name} onChange={(e) => set("color_name", e.target.value)}>
            {COLOR_NAMES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Secondary colours</p>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_VOCAB.filter((c) => c.name !== draft.color_name).slice(0, 16).map((c) => (
              <Chip key={c.name} active={draft.secondary_colors.includes(c.name)} onClick={() => toggleList("secondary_colors", c.name)} aria-pressed={draft.secondary_colors.includes(c.name)}>
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
                {c.name}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Pattern" htmlFor="item-pattern">
          <Select id="item-pattern" value={draft.pattern} onChange={(e) => set("pattern", e.target.value)}>
            {PATTERNS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Material" htmlFor="item-material" hint="only when visible">
          <Select id="item-material" value={draft.material} onChange={(e) => set("material", e.target.value)}>
            {MATERIALS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Fit</p>
          <div className="flex flex-wrap gap-2">
            {FITS.map((f) => (
              <Chip key={f} active={draft.fit === f} onClick={() => set("fit", f)}>
                {f}
              </Chip>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Fashion styles</p>
          <div className="flex flex-wrap gap-2">
            {STYLES.filter((s) => s.id !== "custom").map((s) => (
              <Chip key={s.id} active={draft.styles.includes(s.id)} onClick={() => toggleList("styles", s.id)} aria-pressed={draft.styles.includes(s.id)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Seasons</p>
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((s) => (
              <Chip key={s.id} active={draft.seasons.includes(s.id)} onClick={() => toggleList("seasons", s.id)} aria-pressed={draft.seasons.includes(s.id)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Warmth" hint={`${draft.warmth}/5 · ${WARMTH_LABELS[Math.round(draft.warmth) - 1]}`}>
          <input type="range" min={1} max={5} step={1} value={draft.warmth} onChange={(e) => set("warmth", Number(e.target.value))} className="w-full" aria-label="Warmth" />
        </Field>
        <Field label="Formality" hint={`${draft.formality}/5 · ${FORMALITY_LABELS[Math.max(0, Math.min(4, Math.round(draft.formality) - 1))]}`}>
          <input type="range" min={1} max={5} step={0.5} value={draft.formality} onChange={(e) => set("formality", Number(e.target.value))} className="w-full" aria-label="Formality" />
        </Field>
        <Field label="Notes" htmlFor="item-notes" hint="private" className="sm:col-span-2">
          <TextArea id="item-notes" value={draft.notes} maxLength={600} onChange={(e) => set("notes", e.target.value)} placeholder="Fit, fabric feel, where you wear it…" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button onClick={save} loading={saving} disabled={!dirty}>
          <Save className="h-4 w-4" /> {dirty ? "Save changes" : "Saved"}
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => setDraft(toDraft(base))} disabled={saving}>
            Discard
          </Button>
        ) : null}
        <span className="flex-1" />
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted">Remove {categoryLabel(base.category).toLowerCase()} permanently?</span>
            <Button variant="danger" size="sm" onClick={remove} loading={deleting}>
              Yes, delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={deleting}>
              Cancel
            </Button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted underline decoration-line underline-offset-4 transition-colors hover:text-danger">
            <Trash2 className="h-3.5 w-3.5" /> Delete item
          </button>
        )}
      </div>
    </div>
  );
}
