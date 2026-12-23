"use client";

import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { AlertCircle, Camera, Check, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { CATEGORIES, categoryLabel } from "@/lib/catalog";
import { api, cn } from "@/lib/client";
import { Badge, Button, Field, Input, Notice, buttonClass } from "@/components/ui";
import type { ClothingItem } from "@/lib/types";

type Picked = { key: string; file: File; url: string; category: string };
type UploadResult = {
  key: string;
  filename: string;
  status: "created" | "duplicate" | "error";
  message?: string;
  notice?: string;
  item?: ClothingItem;
  existing?: { id: string; name: string };
};

const MAX_BYTES = 12 * 1024 * 1024;
const MAX_BATCH = 60;
const CONCURRENCY = 3;
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";

export function Uploader({ aiConfigured }: { aiConfigured: boolean }) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [batchCategory, setBatchCategory] = useState("");
  const [name, setName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<UploadResult[] | null>(null);
  const [error, setError] = useState("");
  const pickRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | File[]) {
    setError("");
    const incoming: Picked[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(list)) {
      if (!file.type.startsWith("image/")) {
        rejected.push(`${file.name}: not an image`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejected.push(`${file.name}: larger than 12 MB`);
        continue;
      }
      incoming.push({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: URL.createObjectURL(file),
        category: batchCategory,
      });
    }
    if (rejected.length) setError(`Skipped ${rejected.length} file${rejected.length > 1 ? "s" : ""}: ${rejected.slice(0, 3).join("; ")}`);
    setPicked((prev) => {
      const room = Math.max(0, MAX_BATCH - prev.length);
      if (incoming.length > room) {
        setError((cur) => `${cur ? `${cur} ` : ""}A batch holds up to ${MAX_BATCH} photos. Upload these, then add the next round.`);
        for (const extra of incoming.slice(room)) URL.revokeObjectURL(extra.url);
      }
      return [...prev, ...incoming.slice(0, room)];
    });
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  }

  function remove(key: string) {
    setPicked((prev) => {
      const target = prev.find((p) => p.key === key);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.key !== key);
    });
  }

  function setItemCategory(key: string, category: string) {
    setPicked((prev) => prev.map((p) => (p.key === key ? { ...p, category } : p)));
  }

  function applyCategoryToAll(category: string) {
    setBatchCategory(category);
    setPicked((prev) => prev.map((p) => ({ ...p, category })));
  }

  function clearAll() {
    picked.forEach((p) => URL.revokeObjectURL(p.url));
    setPicked([]);
    setBatchCategory("");
    setName("");
  }

  async function uploadOne(p: Picked, onlyOne: boolean): Promise<UploadResult> {
    try {
      const form = new FormData();
      form.append("files", p.file, p.file.name);
      if (p.category) form.append("category", p.category);
      if (onlyOne && name.trim()) form.append("name", name.trim());
      const data = await api<{ results: Omit<UploadResult, "key">[] }>("/api/items", { method: "POST", body: form });
      const r = data.results[0];
      if (!r) return { key: p.key, filename: p.file.name, status: "error", message: "No response for this photo. Try again." };
      return { ...r, key: p.key, filename: r.filename || p.file.name };
    } catch (e) {
      return { key: p.key, filename: p.file.name, status: "error", message: e instanceof Error ? e.message : "The upload failed. Please try again." };
    }
  }

  async function upload() {
    if (picked.length === 0) {
      setError("Add at least one clothing photo first.");
      return;
    }
    setUploading(true);
    setError("");
    setProgress({ done: 0, total: picked.length });
    const items = [...picked];
    const collected: UploadResult[] = new Array(items.length);
    let cursor = 0;
    let done = 0;
    const onlyOne = items.length === 1;
    try {
      async function worker() {
        for (;;) {
          const index = cursor++;
          if (index >= items.length) return;
          const p = items[index];
          collected[index] = await uploadOne(p, onlyOne);
          done += 1;
          setProgress({ done, total: items.length });
        }
      }
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, () => worker()));
      setResults(collected);
      items.forEach((p) => URL.revokeObjectURL(p.url));
      setPicked([]);
      setBatchCategory("");
      setName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  if (results) {
    const created = results.filter((r) => r.status === "created").length;
    const duplicates = results.filter((r) => r.status === "duplicate").length;
    const failed = results.filter((r) => r.status === "error").length;
    return (
      <div className="space-y-6">
        <Notice tone={failed > 0 ? "warn" : "success"}>
          <p className="font-bold">
            {created} piece{created === 1 ? "" : "s"} added{duplicates ? `, ${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped` : ""}
            {failed ? `, ${failed} failed` : ""}.
          </p>
          {results.find((r) => r.notice) ? (
            <p className="mt-1 text-[12.5px] text-muted">{(results.find((r) => r.notice) as UploadResult).notice}</p>
          ) : null}
        </Notice>
        <ul className="divide-y divide-line-soft">
          {results.map((r) => (
            <li key={r.key} className="flex items-start gap-4 py-4">
              <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-white/70 bg-paper-2">
                {r.item?.has_image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/items/${r.item.id}/image?v=thumb`} alt={r.item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    {r.status === "error" ? <AlertCircle className="h-5 w-5 text-danger" /> : r.status === "duplicate" ? <Trash2 className="h-5 w-5 text-muted" /> : <Check className="h-5 w-5 text-ink" />}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-[14px] font-bold">{r.item?.name ?? r.filename}</p>
                  {r.status === "created" && r.item ? (
                    <Badge tone={r.item.analysis_source === "ai" ? "forest" : "outline"}>
                      {r.item.analysis_source === "ai" ? `AI · ${r.item.analysis_provider || "vision"}` : r.item.analysis_source === "local_cv" ? "Local colour" : "Estimated"}
                    </Badge>
                  ) : null}
                  {r.status === "duplicate" ? <Badge tone="gold">Duplicate</Badge> : null}
                  {r.status === "error" ? <Badge tone="accent">Failed</Badge> : null}
                </div>
                {r.item ? (
                  <p className="mt-0.5 text-[12px] text-muted">
                    {categoryLabel(r.item.category)} · {r.item.color_name}
                    {r.item.styles.length ? ` · ${r.item.styles.join(", ")}` : ""}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[12px] text-muted">{r.message}</p>
                )}
                {r.notice ? <p className="mt-1 text-[12px] leading-relaxed text-muted">{r.notice}</p> : null}
                {r.item ? (
                  <p className="mt-1.5 flex gap-4 text-[12px]">
                    <Link href={`/wardrobe/${r.item.id}`} className="font-semibold underline decoration-line underline-offset-4 hover:decoration-ink">
                      Check & correct details
                    </Link>
                  </p>
                ) : null}
                {r.status === "duplicate" && r.existing ? (
                  <Link href={`/wardrobe/${r.existing.id}`} className="mt-1.5 inline-block text-[12px] font-semibold underline decoration-line underline-offset-4 hover:decoration-ink">
                    Open {r.existing.name}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/wardrobe" className={buttonClass("primary", "md")}>
            Go to My Wardrobe
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setResults(null);
              setBatchCategory("");
              setName("");
            }}
          >
            Upload more
          </Button>
        </div>
      </div>
    );
  }

  const missingCategory = picked.filter((p) => !p.category).length;

  return (
    <div className="space-y-7">
      {!aiConfigured ? (
        <Notice tone="warn">
          AI clothing recognition (Gemini) is not configured on this deployment. FiTLY extracts the real colours from each photo and uses the category you pick
          to estimate style, season and warmth. Choose a category under each photo below — you can still edit every field later.
        </Notice>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
          dragging ? "border-accent bg-danger/5" : "border-ink/20 bg-card",
        )}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-ink/15 bg-paper">
          <Upload className="h-5 w-5 text-ink" strokeWidth={1.8} />
        </span>
        <p className="mt-4 font-display text-[2rem] font-semibold leading-none">Drop all your clothes here</p>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted">
          Shirts, T-shirts, hoodies, jackets, jeans, shoes, accessories — up to {MAX_BATCH} photos at once, 12 MB each. A plain background helps the colour
          analysis. Have more? Upload these, then start another batch.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" variant="primary" size="md" onClick={() => pickRef.current?.click()}>
            <ImagePlus className="h-4 w-4" /> Choose photos
          </Button>
          <Button type="button" variant="secondary" size="md" onClick={() => cameraRef.current?.click()}>
            <Camera className="h-4 w-4" /> Take a photo
          </Button>
        </div>
        <input
          ref={pickRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}

      {picked.length > 0 ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-[14px] font-bold">
              {picked.length} photo{picked.length === 1 ? "" : "s"} ready
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-[12px] font-semibold text-muted">
                Category for all
                <select
                  aria-label="Apply a category to all photos"
                  value={batchCategory}
                  onChange={(e) => applyCategoryToAll(e.target.value)}
                  disabled={uploading}
                  className="h-9 rounded-full border border-ink/15 bg-white px-3 text-[12px] font-semibold text-ink focus:border-denim focus:outline-none"
                >
                  <option value="">Mixed / choose below</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={clearAll}
                className="text-[12px] font-semibold text-muted underline decoration-line underline-offset-4 hover:text-ink disabled:opacity-50"
                disabled={uploading}
              >
                Clear all
              </button>
            </div>
          </div>

          <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-5">
            {picked.map((p) => (
              <li key={p.key}>
                <div className="relative">
                  <div className="aspect-[4/5] overflow-hidden rounded-xl border border-white/70 bg-paper-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.file.name} className="h-full w-full object-cover" />
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(p.key)}
                    disabled={uploading}
                    className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink bg-card text-ink transition-colors hover:bg-ink hover:text-white disabled:opacity-50"
                    aria-label={`Remove ${p.file.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <select
                  aria-label={`Category for ${p.file.name}`}
                  value={p.category}
                  onChange={(e) => setItemCategory(p.key, e.target.value)}
                  disabled={uploading}
                  className={cn(
                    "mt-2 h-9 w-full rounded-lg border bg-white px-2 text-[12px] font-semibold text-ink focus:border-denim focus:outline-none",
                    p.category ? "border-ink/20" : "border-danger/40 text-ink/70",
                  )}
                >
                  <option value="">{aiConfigured ? "Auto (AI detects)" : "Choose category"}</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 truncate px-0.5 text-[10.5px] text-muted" title={p.file.name}>
                  {p.file.name}
                </p>
              </li>
            ))}
          </ul>

          {!aiConfigured && missingCategory > 0 ? (
            <p className="text-[12px] leading-relaxed text-muted">
              {missingCategory} photo{missingCategory === 1 ? " has" : "s have"} no category yet. Photos without a category are saved as “Other clothing”; you can
              pick a category under each photo or use “Category for all”.
            </p>
          ) : null}

          {picked.length === 1 ? (
            <div className="max-w-sm">
              <Field label="Name" hint="Optional" htmlFor="upload-name">
                <Input id="upload-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Black oversized tee" maxLength={80} disabled={uploading} />
              </Field>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={upload} loading={uploading} size="lg">
              {uploading ? `Analysing ${progress.done} of ${progress.total}…` : `Upload ${picked.length} photo${picked.length === 1 ? "" : "s"}`}
            </Button>
            {uploading ? (
              <span className="flex items-center gap-2 text-[12.5px] text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Resizing, stripping metadata and analysing each piece ({progress.done}/{progress.total}). Keep this page open.
              </span>
            ) : (
              <span className="text-[12.5px] text-muted">
                Each piece is processed once and saved with its colour, style, season and warmth.
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
