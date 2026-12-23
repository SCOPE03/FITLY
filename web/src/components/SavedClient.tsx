"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FolderPlus, Trash2 } from "lucide-react";
import { OutfitCard } from "@/components/OutfitCard";
import { Button, Chip, EmptyState, Input, Notice, buttonClass } from "@/components/ui";
import { del, patchJson, postJson } from "@/lib/client";
import type { Collection } from "@/lib/repo";
import type { Outfit } from "@/lib/types";

export function SavedClient({ initialOutfits, initialCollections }: { initialOutfits: Outfit[]; initialCollections: Collection[] }) {
  const [outfits, setOutfits] = useState(initialOutfits);
  const [collections, setCollections] = useState(initialCollections);
  const [activeCollection, setActiveCollection] = useState<string>("all");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const shown = activeCollection === "all" ? outfits : outfits.filter((o) => collections.find((c) => c.id === activeCollection)?.outfit_ids.includes(o.id));

  async function createCollection(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setMessage(null);
    try {
      const res = await postJson<{ collection: Collection }>("/api/collections", { name: newName.trim() });
      setCollections((prev) => [{ ...res.collection, outfit_ids: [] }, ...prev]);
      setNewName("");
      setMessage({ tone: "success", text: `Collection “${res.collection.name}” created.` });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not create the collection." });
    } finally {
      setCreating(false);
    }
  }

  async function deleteCollection(id: string) {
    setPending(`collection-${id}`);
    setMessage(null);
    try {
      await del(`/api/collections?id=${encodeURIComponent(id)}`);
      setCollections((prev) => prev.filter((c) => c.id !== id));
      if (activeCollection === id) setActiveCollection("all");
      setMessage({ tone: "success", text: "Collection deleted. The outfits are still saved." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not delete the collection." });
    } finally {
      setPending(null);
    }
  }

  async function setMembership(collectionId: string, outfitId: string, action: "add" | "remove") {
    setPending(`${collectionId}-${outfitId}`);
    setMessage(null);
    try {
      const res = await patchJson<{ collections: Collection[] }>("/api/collections", { id: collectionId, outfitId, action });
      setCollections(res.collections.map((c) => ({ ...c })));
      setMessage({ tone: "success", text: action === "add" ? "Added to the collection." : "Removed from the collection." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not update the collection." });
    } finally {
      setPending(null);
    }
  }

  function handleSavedChange(outfitId: string, saved: boolean) {
    if (saved) return;
    setOutfits((prev) => prev.filter((o) => o.id !== outfitId));
    setCollections((prev) => prev.map((c) => ({ ...c, outfit_ids: c.outfit_ids.filter((id) => id !== outfitId) })));
  }

  if (initialOutfits.length === 0) {
    return (
      <EmptyState
        title="No saved outfits yet"
        action={
          <Link href="/outfits/generate" className={buttonClass("primary", "lg")}>
            Generate outfits
          </Link>
        }
      >
        Save any look from the generator, the stylist or your daily recommendation, and it will live here in collections for the days you need it.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={activeCollection === "all"} onClick={() => setActiveCollection("all")}>
            All saved <span className="tabular-nums opacity-60">{outfits.length}</span>
          </Chip>
          {collections.map((c) => (
            <span key={c.id} className="inline-flex items-center">
              <Chip active={activeCollection === c.id} onClick={() => setActiveCollection(c.id)} className={c.id === activeCollection ? "rounded-r-none" : undefined}>
                {c.name} <span className="tabular-nums opacity-60">{c.outfit_ids.filter((id) => outfits.some((o) => o.id === id)).length}</span>
              </Chip>
              {activeCollection === c.id ? (
                <button
                  type="button"
                  onClick={() => deleteCollection(c.id)}
                  disabled={pending === `collection-${c.id}`}
                  className="inline-flex h-[30px] items-center rounded-r-full border border-l-0 border-ink bg-ink px-2 text-paper transition-colors hover:text-danger"
                  aria-label={`Delete collection ${c.name}`}
                  title="Delete collection"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
        <form onSubmit={createCollection} className="flex max-w-md items-center gap-2">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New collection name — e.g. Client meetings" maxLength={60} className="h-9 text-xs" aria-label="New collection name" />
          <Button type="submit" variant="secondary" size="sm" loading={creating} disabled={!newName.trim()}>
            <FolderPlus className="h-3.5 w-3.5" /> Create
          </Button>
        </form>
      </div>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      {shown.length === 0 ? (
        <EmptyState title="This collection is empty" action={<Button variant="secondary" onClick={() => setActiveCollection("all")}>Show all saved outfits</Button>}>
          Use “Add to collection” under any saved outfit to file it here.
        </EmptyState>
      ) : (
        <div className="grid gap-x-6 gap-y-10 lg:grid-cols-2">
          {shown.map((outfit) => (
            <div key={outfit.id}>
              <OutfitCard outfit={outfit} onSavedChange={(saved) => handleSavedChange(outfit.id, saved)} />
              {collections.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1">
                  {activeCollection !== "all" ? (
                    <Button variant="ghost" size="sm" className="border border-ink/15" onClick={() => setMembership(activeCollection, outfit.id, "remove")} loading={pending === `${activeCollection}-${outfit.id}`}>
                      Remove from this collection
                    </Button>
                  ) : null}
                  <label className="flex items-center gap-2 text-[12px] text-muted">
                    <span className="sr-only">Add {outfit.name} to a collection</span>
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setMembership(e.target.value, outfit.id, "add");
                      }}
                      className="h-8 rounded-xl border border-ink/15 bg-card px-2 text-[12px] text-ink"
                      disabled={pending !== null && pending.endsWith(outfit.id)}
                    >
                      <option value="">Add to collection…</option>
                      {collections
                        .filter((c) => !c.outfit_ids.includes(outfit.id))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
