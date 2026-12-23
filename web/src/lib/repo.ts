import { all, get, newId, nowIso, run } from "./db";
import { colorHexForName } from "./color";
import type {
  AiMeta,
  AnalysisSource,
  ClothingItem,
  CommunityComment,
  CommunityPost,
  Outfit,
  Profile,
  ScoreBreakdown,
  User,
} from "./types";

type ItemRow = {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color_name: string;
  color_hex: string;
  secondary_colors: string;
  pattern: string;
  material: string;
  styles: string;
  seasons: string;
  warmth: number;
  formality: number;
  fit: string;
  notes: string;
  favorite: number;
  wear_count: number;
  last_worn_at: string | null;
  analysis_source: string;
  analysis_provider: string;
  ai_confidence: number | null;
  ai_meta: string;
  image_hash: string | null;
  image_full: string | null;
  image_thumb: string | null;
  created_at: string;
  updated_at: string;
};

type OutfitRow = {
  id: string;
  user_id: string;
  name: string;
  description: string;
  item_ids: string;
  score: number;
  breakdown: string;
  explanation: string;
  style: string;
  occasion: string;
  season: string;
  weather: string;
  source: string;
  created_at: string;
  saved?: number;
};

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function mapItem(row: ItemRow): ClothingItem {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    category: row.category,
    color_name: row.color_name,
    color_hex: row.color_hex,
    secondary_colors: parseJson<string[]>(row.secondary_colors, []),
    pattern: row.pattern,
    material: row.material,
    styles: parseJson<string[]>(row.styles, []),
    seasons: parseJson<string[]>(row.seasons, []),
    warmth: row.warmth,
    formality: row.formality,
    fit: row.fit,
    notes: row.notes,
    favorite: !!row.favorite,
    wear_count: row.wear_count,
    last_worn_at: row.last_worn_at,
    analysis_source: row.analysis_source as AnalysisSource,
    analysis_provider: row.analysis_provider,
    ai_confidence: row.ai_confidence,
    ai_meta: parseJson<AiMeta>(row.ai_meta, {}),
    image_hash: row.image_hash,
    has_image: !!row.image_thumb,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// ---------- profile ----------

type ProfileRow = {
  user_id: string;
  preferred_styles: string;
  favorite_colors: string;
  avoided_colors: string;
  preferred_fits: string;
  preferred_occasions: string;
  inspiration: string;
  city: string;
  updated_at: string;
};

export function getProfile(userId: string): Profile {
  let row = get<ProfileRow>("SELECT * FROM profiles WHERE user_id = ?", userId);
  if (!row) {
    run("INSERT INTO profiles (user_id, updated_at) VALUES (?, ?)", userId, nowIso());
    row = get<ProfileRow>("SELECT * FROM profiles WHERE user_id = ?", userId)!;
  }
  return {
    user_id: row.user_id,
    preferred_styles: parseJson<string[]>(row.preferred_styles, []),
    favorite_colors: parseJson<string[]>(row.favorite_colors, []),
    avoided_colors: parseJson<string[]>(row.avoided_colors, []),
    preferred_fits: parseJson<string[]>(row.preferred_fits, []),
    preferred_occasions: parseJson<string[]>(row.preferred_occasions, []),
    inspiration: row.inspiration,
    city: row.city,
    updated_at: row.updated_at,
  };
}

export function updateProfile(
  userId: string,
  patch: Partial<Pick<Profile, "preferred_styles" | "favorite_colors" | "avoided_colors" | "preferred_fits" | "preferred_occasions" | "inspiration" | "city">>,
): Profile {
  const current = getProfile(userId);
  const next = { ...current, ...patch };
  run(
    `UPDATE profiles SET preferred_styles = ?, favorite_colors = ?, avoided_colors = ?, preferred_fits = ?,
       preferred_occasions = ?, inspiration = ?, city = ?, updated_at = ? WHERE user_id = ?`,
    JSON.stringify(next.preferred_styles),
    JSON.stringify(next.favorite_colors),
    JSON.stringify(next.avoided_colors),
    JSON.stringify(next.preferred_fits),
    JSON.stringify(next.preferred_occasions),
    next.inspiration,
    next.city,
    nowIso(),
    userId,
  );
  return getProfile(userId);
}

// ---------- items ----------

export function listItems(userId: string, opts: { q?: string; category?: string; favorite?: boolean; sort?: string } = {}): ClothingItem[] {
  const where = ["user_id = ?"];
  const params: string[] = [userId];
  if (opts.category && opts.category !== "all") {
    where.push("category = ?");
    params.push(opts.category);
  }
  if (opts.favorite) where.push("favorite = 1");
  if (opts.q) {
    where.push("(lower(name) LIKE ? OR lower(color_name) LIKE ? OR lower(pattern) LIKE ? OR lower(material) LIKE ? OR lower(styles) LIKE ? OR lower(notes) LIKE ?)");
    const like = `%${opts.q.toLowerCase().replace(/[%_]/g, "")}%`;
    params.push(like, like, like, like, like, like);
  }
  let order = "created_at DESC";
  if (opts.sort === "wear") order = "wear_count DESC, created_at DESC";
  if (opts.sort === "name") order = "lower(name) ASC";
  if (opts.sort === "least") order = "wear_count ASC, created_at DESC";
  const rows = all<ItemRow>(`SELECT * FROM clothing_items WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 500`, ...params);
  return rows.map(mapItem);
}

export function getItemRow(userId: string, id: string): ItemRow | undefined {
  return get<ItemRow>("SELECT * FROM clothing_items WHERE id = ? AND user_id = ?", id, userId);
}

export function getItem(userId: string, id: string): ClothingItem | null {
  const row = getItemRow(userId, id);
  return row ? mapItem(row) : null;
}

export function getItemsByIds(userId: string, ids: string[]): ClothingItem[] {
  if (!ids.length) return [];
  const placeholders = ids.map(() => "?").join(",");
  const rows = all<ItemRow>(`SELECT * FROM clothing_items WHERE user_id = ? AND id IN (${placeholders})`, userId, ...ids);
  const map = new Map(rows.map((r) => [r.id, mapItem(r)]));
  return ids.map((id) => map.get(id)).filter((i): i is ClothingItem => !!i);
}

export type NewItemInput = {
  id: string;
  name: string;
  category: string;
  color_name: string;
  color_hex: string;
  secondary_colors?: string[];
  pattern?: string;
  material?: string;
  styles?: string[];
  seasons?: string[];
  warmth: number;
  formality: number;
  fit?: string;
  notes?: string;
  analysis_source: AnalysisSource;
  analysis_provider?: string;
  ai_confidence?: number | null;
  ai_meta?: AiMeta;
  image_hash?: string | null;
  image_full?: string | null;
  image_thumb?: string | null;
};

export function createItem(userId: string, input: NewItemInput): ClothingItem {
  const now = nowIso();
  run(
    `INSERT INTO clothing_items (id, user_id, name, category, color_name, color_hex, secondary_colors, pattern, material,
       styles, seasons, warmth, formality, fit, notes, analysis_source, analysis_provider, ai_confidence, ai_meta,
       image_hash, image_full, image_thumb, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.id,
    userId,
    input.name,
    input.category,
    input.color_name,
    input.color_hex,
    JSON.stringify(input.secondary_colors ?? []),
    input.pattern ?? "solid",
    input.material ?? "unknown",
    JSON.stringify(input.styles ?? []),
    JSON.stringify(input.seasons ?? []),
    input.warmth,
    input.formality,
    input.fit ?? "regular",
    input.notes ?? "",
    input.analysis_source,
    input.analysis_provider ?? "",
    input.ai_confidence ?? null,
    JSON.stringify(input.ai_meta ?? {}),
    input.image_hash ?? null,
    input.image_full ?? null,
    input.image_thumb ?? null,
    now,
    now,
  );
  return getItem(userId, input.id)!;
}

const ITEM_PATCH_COLUMNS: Record<string, string> = {
  name: "name",
  category: "category",
  color_name: "color_name",
  color_hex: "color_hex",
  pattern: "pattern",
  material: "material",
  fit: "fit",
  notes: "notes",
  warmth: "warmth",
  formality: "formality",
  favorite: "favorite",
};

export function updateItem(userId: string, id: string, patch: Record<string, unknown>): ClothingItem | null {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  for (const [key, col] of Object.entries(ITEM_PATCH_COLUMNS)) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = ?`);
      const v = patch[key];
      params.push(typeof v === "boolean" ? (v ? 1 : 0) : (v as string | number | null));
    }
  }
  for (const key of ["secondary_colors", "styles", "seasons"]) {
    if (patch[key] !== undefined) {
      sets.push(`${key} = ?`);
      params.push(JSON.stringify(patch[key]));
    }
  }
  if (patch.ai_meta !== undefined) {
    sets.push("ai_meta = ?");
    params.push(JSON.stringify(patch.ai_meta));
  }
  if (patch.color_name !== undefined && patch.color_hex === undefined) {
    sets.push("color_hex = ?");
    params.push(colorHexForName(String(patch.color_name)));
  }
  if (patch.analysis_source !== undefined) {
    sets.push("analysis_source = ?");
    params.push(String(patch.analysis_source));
  }
  sets.push("updated_at = ?");
  params.push(nowIso());
  run(`UPDATE clothing_items SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`, ...params, id, userId);
  return getItem(userId, id);
}

export function deleteItem(userId: string, id: string): boolean {
  const existing = getItemRow(userId, id);
  if (!existing) return false;
  // Shared looks that contain this piece are removed, so the Style Wall never shows a look with a missing item.
  const sharedPosts = all<{ id: string }>(
    "SELECT DISTINCT p.id FROM community_posts p JOIN community_post_items pi ON pi.post_id = p.id WHERE pi.item_id = ?",
    id,
  );
  for (const post of sharedPosts) removeCommunityPostRow(post.id);
  run("DELETE FROM clothing_items WHERE id = ? AND user_id = ?", id, userId);

  // Remove references from outfits so no outfit points at clothes the user no longer owns.
  const outfits = all<{ id: string; item_ids: string }>("SELECT id, item_ids FROM outfits WHERE user_id = ?", userId);
  for (const o of outfits) {
    const ids = parseJson<string[]>(o.item_ids, []);
    if (!ids.includes(id)) continue;
    const remaining = ids.filter((x) => x !== id);
    if (remaining.length === 0) {
      run("DELETE FROM outfits WHERE id = ? AND user_id = ?", o.id, userId);
    } else {
      run("UPDATE outfits SET item_ids = ? WHERE id = ? AND user_id = ?", JSON.stringify(remaining), o.id, userId);
    }
  }
  return true;
}

export function findDuplicateItem(userId: string, imageHash: string): ClothingItem | null {
  const row = get<ItemRow>("SELECT * FROM clothing_items WHERE user_id = ? AND image_hash = ?", userId, imageHash);
  return row ? mapItem(row) : null;
}

// ---------- outfits ----------

export type OutfitInput = {
  name: string;
  description?: string;
  itemIds: string[];
  score: number;
  breakdown: ScoreBreakdown;
  explanation: string;
  style?: string;
  occasion?: string;
  season?: string;
  weather?: string;
  source?: string;
};

function mapOutfitRow(row: OutfitRow): Outfit {
  const itemIds = parseJson<string[]>(row.item_ids, []);
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    description: row.description,
    item_ids: itemIds,
    items: getItemsByIds(row.user_id, itemIds),
    score: row.score,
    breakdown: parseJson<ScoreBreakdown>(row.breakdown, { total: row.score, parts: [] }),
    explanation: row.explanation,
    style: row.style,
    occasion: row.occasion,
    season: row.season,
    weather: row.weather,
    source: row.source,
    saved: !!row.saved,
    created_at: row.created_at,
  };
}

export function createOutfit(userId: string, input: OutfitInput, save = false): Outfit {
  const id = newId();
  run(
    `INSERT INTO outfits (id, user_id, name, description, item_ids, score, breakdown, explanation, style, occasion, season, weather, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    input.name,
    input.description ?? "",
    JSON.stringify(input.itemIds),
    Math.round(input.score * 10) / 10,
    JSON.stringify(input.breakdown),
    input.explanation,
    input.style ?? "",
    input.occasion ?? "",
    input.season ?? "",
    input.weather ?? "",
    input.source ?? "generator",
    nowIso(),
  );
  if (save) setSavedOutfit(userId, id, true);
  return getOutfit(userId, id)!;
}

export function getOutfit(userId: string, id: string): Outfit | null {
  const row = get<OutfitRow>(
    `SELECT o.*, CASE WHEN s.outfit_id IS NULL THEN 0 ELSE 1 END AS saved
       FROM outfits o LEFT JOIN saved_outfits s ON s.outfit_id = o.id AND s.user_id = o.user_id
      WHERE o.id = ? AND o.user_id = ?`,
    id,
    userId,
  );
  return row ? mapOutfitRow(row) : null;
}

export function listOutfits(userId: string, opts: { saved?: boolean; limit?: number; source?: string } = {}): Outfit[] {
  const where = ["o.user_id = ?"];
  const params: (string | number)[] = [userId];
  if (opts.saved) where.push("s.outfit_id IS NOT NULL");
  if (opts.source) {
    where.push("o.source = ?");
    params.push(opts.source);
  }
  params.push(opts.limit ?? 100);
  const rows = all<OutfitRow>(
    `SELECT o.*, CASE WHEN s.outfit_id IS NULL THEN 0 ELSE 1 END AS saved
       FROM outfits o LEFT JOIN saved_outfits s ON s.outfit_id = o.id AND s.user_id = o.user_id
      WHERE ${where.join(" AND ")} ORDER BY o.created_at DESC LIMIT ?`,
    ...params,
  );
  return rows.map(mapOutfitRow);
}

export function setSavedOutfit(userId: string, outfitId: string, saved: boolean): boolean {
  const owns = get<{ id: string }>("SELECT id FROM outfits WHERE id = ? AND user_id = ?", outfitId, userId);
  if (!owns) return false;
  if (saved) {
    run("INSERT OR IGNORE INTO saved_outfits (user_id, outfit_id, saved_at) VALUES (?, ?, ?)", userId, outfitId, nowIso());
  } else {
    run("DELETE FROM saved_outfits WHERE user_id = ? AND outfit_id = ?", userId, outfitId);
  }
  return true;
}

export function deleteOutfit(userId: string, outfitId: string): boolean {
  const res = run("DELETE FROM outfits WHERE id = ? AND user_id = ?", outfitId, userId);
  return res.changes > 0;
}

export function addFeedback(userId: string, outfitId: string, rating: number, note: string): void {
  run(
    "INSERT INTO outfit_feedback (id, user_id, outfit_id, rating, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId(),
    userId,
    outfitId,
    rating,
    note,
    nowIso(),
  );
}

export function getLatestFeedback(userId: string, outfitId: string): { rating: number; note: string; created_at: string } | null {
  const row = get<{ rating: number; note: string; created_at: string }>(
    "SELECT rating, note, created_at FROM outfit_feedback WHERE user_id = ? AND outfit_id = ? ORDER BY created_at DESC LIMIT 1",
    userId,
    outfitId,
  );
  return row ? { rating: row.rating, note: row.note, created_at: row.created_at } : null;
}

export function markOutfitWorn(userId: string, outfitId: string, wornOn: string, notes = ""): boolean {
  const outfit = getOutfit(userId, outfitId);
  if (!outfit) return false;
  run(
    "INSERT INTO outfit_history (id, user_id, outfit_id, worn_on, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId(),
    userId,
    outfitId,
    wornOn,
    notes,
    nowIso(),
  );
  for (const item of outfit.items) {
    run("UPDATE clothing_items SET wear_count = wear_count + 1, last_worn_at = ? WHERE id = ? AND user_id = ?", wornOn, item.id, userId);
  }
  return true;
}

export type HistoryEntry = {
  id: string;
  worn_on: string;
  notes: string;
  created_at: string;
  outfit: Outfit;
  feedback: { rating: number; note: string } | null;
};

export function listHistory(userId: string, limit = 60): HistoryEntry[] {
  const rows = all<{ id: string; outfit_id: string; worn_on: string; notes: string; created_at: string }>(
    "SELECT id, outfit_id, worn_on, notes, created_at FROM outfit_history WHERE user_id = ? ORDER BY worn_on DESC, created_at DESC LIMIT ?",
    userId,
    limit,
  );
  const entries: HistoryEntry[] = [];
  for (const r of rows) {
    const outfit = getOutfit(userId, r.outfit_id);
    if (!outfit) continue;
    entries.push({ id: r.id, worn_on: r.worn_on, notes: r.notes, created_at: r.created_at, outfit, feedback: getLatestFeedback(userId, r.outfit_id) });
  }
  return entries;
}

export function deleteHistoryEntry(userId: string, id: string): boolean {
  return run("DELETE FROM outfit_history WHERE id = ? AND user_id = ?", id, userId).changes > 0;
}

// ---------- daily + calendar ----------

export function getDailyRecommendation(userId: string, date: string): Outfit | null {
  const row = get<{ outfit_id: string }>("SELECT outfit_id FROM daily_recommendations WHERE user_id = ? AND date = ?", userId, date);
  return row ? getOutfit(userId, row.outfit_id) : null;
}

export function saveDailyRecommendation(userId: string, date: string, outfitId: string): void {
  run(
    "INSERT INTO daily_recommendations (id, user_id, date, outfit_id, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, date) DO UPDATE SET outfit_id = excluded.outfit_id, created_at = excluded.created_at",
    newId(),
    userId,
    date,
    outfitId,
    nowIso(),
  );
}

export function recentOutfitKeys(userId: string, days: number): string[] {
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const keys: string[] = [];
  const recs = all<{ item_ids: string }>(
    `SELECT o.item_ids FROM daily_recommendations d JOIN outfits o ON o.id = d.outfit_id
      WHERE d.user_id = ? AND d.date >= ?`,
    userId,
    cutoff,
  );
  for (const r of recs) keys.push(parseJson<string[]>(r.item_ids, []).slice().sort().join("|"));
  const hist = all<{ item_ids: string }>(
    `SELECT o.item_ids FROM outfit_history h JOIN outfits o ON o.id = h.outfit_id
      WHERE h.user_id = ? AND h.worn_on >= ?`,
    userId,
    cutoff,
  );
  for (const r of hist) keys.push(parseJson<string[]>(r.item_ids, []).slice().sort().join("|"));
  return keys;
}

export function recentWornItemIds(userId: string, days: number): string[] {
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const rows = all<{ item_ids: string }>(
    `SELECT o.item_ids FROM outfit_history h JOIN outfits o ON o.id = h.outfit_id WHERE h.user_id = ? AND h.worn_on >= ?`,
    userId,
    cutoff,
  );
  return [...new Set(rows.flatMap((r) => parseJson<string[]>(r.item_ids, [])))];
}

export type CalendarEntry = {
  id: string;
  date: string;
  occasion: string;
  notes: string;
  outfit: Outfit;
};

export function listCalendar(userId: string, from: string, to: string): CalendarEntry[] {
  const rows = all<{ id: string; date: string; occasion: string; notes: string; outfit_id: string }>(
    "SELECT id, date, occasion, notes, outfit_id FROM calendar_plan WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date ASC",
    userId,
    from,
    to,
  );
  const entries: CalendarEntry[] = [];
  for (const r of rows) {
    const outfit = getOutfit(userId, r.outfit_id);
    if (outfit) entries.push({ id: r.id, date: r.date, occasion: r.occasion, notes: r.notes, outfit });
  }
  return entries;
}

export function scheduleOutfit(userId: string, date: string, outfitId: string, occasion: string, notes: string): CalendarEntry | null {
  const outfit = getOutfit(userId, outfitId);
  if (!outfit) return null;
  run(
    `INSERT INTO calendar_plan (id, user_id, date, outfit_id, occasion, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET outfit_id = excluded.outfit_id, occasion = excluded.occasion, notes = excluded.notes`,
    newId(),
    userId,
    date,
    outfitId,
    occasion,
    notes,
    nowIso(),
  );
  const row = get<{ id: string }>("SELECT id FROM calendar_plan WHERE user_id = ? AND date = ?", userId, date);
  return { id: row!.id, date, occasion, notes, outfit };
}

export function unschedule(userId: string, idOrDate: string): boolean {
  return run("DELETE FROM calendar_plan WHERE user_id = ? AND (id = ? OR date = ?)", userId, idOrDate, idOrDate).changes > 0;
}

// ---------- collections ----------

export type Collection = { id: string; name: string; created_at: string; outfit_ids: string[] };

export function listCollections(userId: string): Collection[] {
  const rows = all<{ id: string; name: string; created_at: string }>("SELECT id, name, created_at FROM collections WHERE user_id = ? ORDER BY created_at DESC", userId);
  return rows.map((r) => ({
    ...r,
    outfit_ids: all<{ outfit_id: string }>("SELECT outfit_id FROM collection_outfits WHERE collection_id = ?", r.id).map((x) => x.outfit_id),
  }));
}

export function createCollection(userId: string, name: string): Collection {
  const id = newId();
  run("INSERT INTO collections (id, user_id, name, created_at) VALUES (?, ?, ?, ?)", id, userId, name, nowIso());
  return { id, name, created_at: nowIso(), outfit_ids: [] };
}

export function deleteCollection(userId: string, id: string): boolean {
  return run("DELETE FROM collections WHERE id = ? AND user_id = ?", id, userId).changes > 0;
}

export function addOutfitToCollection(userId: string, collectionId: string, outfitId: string): boolean {
  const owns = get<{ cid: string }>("SELECT c.id AS cid FROM collections c JOIN outfits o ON o.user_id = c.user_id WHERE c.id = ? AND c.user_id = ? AND o.id = ? AND o.user_id = ?", collectionId, userId, outfitId, userId);
  if (!owns) return false;
  run("INSERT OR IGNORE INTO collection_outfits (collection_id, outfit_id) VALUES (?, ?)", collectionId, outfitId);
  return true;
}

export function removeOutfitFromCollection(userId: string, collectionId: string, outfitId: string): boolean {
  const owns = get<{ id: string }>("SELECT id FROM collections WHERE id = ? AND user_id = ?", collectionId, userId);
  if (!owns) return false;
  run("DELETE FROM collection_outfits WHERE collection_id = ? AND outfit_id = ?", collectionId, outfitId);
  return true;
}

// ---------- learned preferences ----------

export function getLearnedPreferences(userId: string): { styles: Record<string, number>; colors: Record<string, number> } {
  const styleScores: Record<string, number> = {};
  const colorScores: Record<string, number> = {};
  const bump = (map: Record<string, number>, key: string, delta: number) => {
    if (!key) return;
    map[key] = (map[key] ?? 0) + delta;
  };

  const feedback = all<{ rating: number; style: string; item_ids: string }>(
    `SELECT f.rating, o.style, o.item_ids FROM outfit_feedback f JOIN outfits o ON o.id = f.outfit_id
      WHERE f.user_id = ? ORDER BY f.created_at DESC LIMIT 80`,
    userId,
  );
  for (const f of feedback) {
    if (f.rating === 0) continue;
    const delta = f.rating > 0 ? 1 : -0.7;
    bump(styleScores, f.style, delta);
    const items = getItemsByIds(userId, parseJson<string[]>(f.item_ids, []));
    for (const item of items) {
      bump(colorScores, item.color_name, delta * 0.6);
      for (const s of item.styles) bump(styleScores, s, delta * 0.5);
    }
  }

  const saved = all<{ style: string; item_ids: string }>(
    `SELECT o.style, o.item_ids FROM saved_outfits s JOIN outfits o ON o.id = s.outfit_id WHERE s.user_id = ? ORDER BY s.saved_at DESC LIMIT 40`,
    userId,
  );
  for (const s of saved) {
    bump(styleScores, s.style, 0.4);
    const items = getItemsByIds(userId, parseJson<string[]>(s.item_ids, []));
    for (const item of items) {
      bump(colorScores, item.color_name, 0.25);
      for (const st of item.styles) bump(styleScores, st, 0.2);
    }
  }

  return { styles: normalizeScores(styleScores), colors: normalizeScores(colorScores) };
}

function normalizeScores(map: Record<string, number>): Record<string, number> {
  const values = Object.values(map);
  const max = Math.max(1, ...values.map((v) => Math.abs(v)));
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) out[k] = Math.max(-1, Math.min(1, v / max));
  return out;
}

// ---------- stylist messages ----------

export type StylistMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  outfits: { id?: string; name: string; item_ids: string[]; score?: number; reason?: string }[];
  meta: Record<string, unknown>;
  created_at: string;
};

export function listStylistMessages(userId: string, limit = 60): StylistMessage[] {
  const rows = all<{ id: string; role: string; content: string; outfits: string; meta: string; created_at: string }>(
    "SELECT id, role, content, outfits, meta, created_at FROM stylist_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    userId,
    limit,
  );
  return rows.reverse().map((r) => ({
    id: r.id,
    role: r.role as "user" | "assistant",
    content: r.content,
    outfits: parseJson(r.outfits, []),
    meta: parseJson<Record<string, unknown>>(r.meta, {}),
    created_at: r.created_at,
  }));
}

export function addStylistMessage(userId: string, role: "user" | "assistant", content: string, outfits: StylistMessage["outfits"] = [], meta: Record<string, unknown> = {}): StylistMessage {
  const id = newId();
  const created = nowIso();
  run(
    "INSERT INTO stylist_messages (id, user_id, role, content, outfits, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    id,
    userId,
    role,
    content,
    JSON.stringify(outfits),
    JSON.stringify(meta),
    created,
  );
  return { id, role, content, outfits, meta, created_at: created };
}

export function clearStylistMessages(userId: string): void {
  run("DELETE FROM stylist_messages WHERE user_id = ?", userId);
}

// ---------- AI usage ----------

export function countAiCallsToday(userId: string, provider = "gemini"): number {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const row = get<{ c: number }>("SELECT COUNT(*) AS c FROM ai_usage WHERE user_id = ? AND provider = ? AND created_at >= ?", userId, provider, start.toISOString());
  return row?.c ?? 0;
}

export function logAiUsage(userId: string, entry: { provider: string; model: string; operation: string; inputTokens?: number; outputTokens?: number; costUsd?: number }): void {
  run(
    "INSERT INTO ai_usage (id, user_id, provider, model, operation, input_tokens, output_tokens, cost_usd, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    newId(),
    userId,
    entry.provider,
    entry.model,
    entry.operation,
    entry.inputTokens ?? 0,
    entry.outputTokens ?? 0,
    entry.costUsd ?? 0,
    nowIso(),
  );
}

export function aiUsageSummary(userId: string): { today: number; month: number; totalTokens: number; totalCost: number; byOperation: { operation: string; calls: number; tokens: number; cost: number }[] } {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const today = get<{ c: number }>("SELECT COUNT(*) AS c FROM ai_usage WHERE user_id = ? AND created_at >= ?", userId, todayStart.toISOString())?.c ?? 0;
  const month = get<{ c: number }>("SELECT COUNT(*) AS c FROM ai_usage WHERE user_id = ? AND created_at >= ?", userId, monthStart.toISOString())?.c ?? 0;
  const totals = get<{ t: number; c: number }>("SELECT COALESCE(SUM(input_tokens + output_tokens), 0) AS t, COALESCE(SUM(cost_usd), 0) AS c FROM ai_usage WHERE user_id = ?", userId);
  const byOperation = all<{ operation: string; calls: number; tokens: number; cost: number }>(
    "SELECT operation, COUNT(*) AS calls, COALESCE(SUM(input_tokens + output_tokens), 0) AS tokens, COALESCE(SUM(cost_usd), 0) AS cost FROM ai_usage WHERE user_id = ? AND created_at >= ? GROUP BY operation ORDER BY calls DESC",
    userId,
    monthStart.toISOString(),
  ).map((r) => ({ operation: r.operation, calls: r.calls, tokens: r.tokens, cost: r.cost }));
  return { today, month, totalTokens: totals?.t ?? 0, totalCost: totals?.c ?? 0, byOperation };
}

// ---------- users ----------

export function updateUserProfile(userId: string, patch: { name?: string }): User | null {
  if (patch.name !== undefined) run("UPDATE users SET name = ? WHERE id = ?", patch.name, userId);
  const row = get<User>("SELECT id, email, name, created_at FROM users WHERE id = ?", userId);
  return row ?? null;
}

export function updateUserPassword(userId: string, passwordHash: string): void {
  run("UPDATE users SET password_hash = ? WHERE id = ?", passwordHash, userId);
}

export function deleteUserAccount(userId: string): void {
  run("DELETE FROM users WHERE id = ?", userId);
}

export function getUserPasswordHash(userId: string): string | null {
  return get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", userId)?.password_hash ?? null;
}

export function getOutfitFeedbackSummary(userId: string, outfitId: string): { rating: number; note: string; created_at: string } | null {
  return getLatestFeedback(userId, outfitId);
}

// ---------- Style Wall (community) ----------

type CommunityPostRow = {
  id: string;
  user_id: string;
  outfit_id: string | null;
  caption: string;
  style: string;
  occasion: string;
  created_at: string;
  author_name: string;
  like_count: number;
  liked: number;
  comment_count: number;
  item_count: number;
};

export type ReportTargetType = "post" | "comment";

/** Three different members must report the same post or comment before it is hidden for everyone. */
const COMMUNITY_HIDE_AT = 3;

/**
 * Public author label for the Style Wall. Only the first word of the account name is shown,
 * so family names never become public. Emails are never read or returned here.
 */
function communityAuthorName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  if (!first || first.includes("@")) return "FiTLY member";
  return first.slice(0, 24);
}

function mapCommunityPost(row: CommunityPostRow, viewerId: string): CommunityPost | null {
  if (row.item_count === 0) return null;
  const items = all<ItemRow>(
    `SELECT i.* FROM community_post_items p JOIN clothing_items i ON i.id = p.item_id
      WHERE p.post_id = ? ORDER BY p.position ASC, i.created_at ASC`,
    row.id,
  ).map(mapItem);
  // If any piece was deleted, the shared look is stale: hide it instead of showing a board with a hole.
  if (items.length !== row.item_count) return null;
  return {
    id: row.id,
    caption: row.caption,
    style: row.style,
    occasion: row.occasion,
    created_at: row.created_at,
    author: {
      name: communityAuthorName(row.author_name),
      isMe: row.user_id === viewerId,
    },
    items,
    like_count: Number(row.like_count ?? 0),
    liked: !!row.liked,
    comment_count: Number(row.comment_count ?? 0),
    mine: row.user_id === viewerId,
  };
}

const POST_REPORTS = "(SELECT COUNT(DISTINCT r.reporter_id) FROM community_reports r WHERE r.target_type = 'post' AND r.target_id = p.id)";
const COMMENT_REPORTS = "(SELECT COUNT(DISTINCT r.reporter_id) FROM community_reports r WHERE r.target_type = 'comment' AND r.target_id = c.id)";

const COMMUNITY_POST_SELECT = `
  SELECT p.id, p.user_id, p.outfit_id, p.caption, p.style, p.occasion, p.created_at,
         u.name AS author_name,
         (SELECT COUNT(*) FROM community_likes l WHERE l.post_id = p.id) AS like_count,
         EXISTS(SELECT 1 FROM community_likes l2 WHERE l2.post_id = p.id AND l2.user_id = ?) AS liked,
         (SELECT COUNT(*) FROM community_comments c WHERE c.post_id = p.id AND ${COMMENT_REPORTS} < ${COMMUNITY_HIDE_AT}) AS comment_count,
         (SELECT COUNT(*) FROM community_post_items pi WHERE pi.post_id = p.id) AS item_count
    FROM community_posts p
    JOIN users u ON u.id = p.user_id
`;

/** A post is visible when fewer than 3 different members reported it and the viewer did not hide it. */
const POST_VISIBLE = `${POST_REPORTS} < ${COMMUNITY_HIDE_AT}
  AND NOT EXISTS (SELECT 1 FROM community_hides h WHERE h.target_type = 'post' AND h.target_id = p.id AND h.user_id = ?)`;

function postVisibleTo(viewerId: string, postId: string): boolean {
  return !!get<{ id: string }>(`SELECT p.id FROM community_posts p WHERE p.id = ? AND ${POST_VISIBLE}`, postId, viewerId);
}

export function getCommunityPosts(viewerId: string, opts: { mine?: boolean; limit?: number } = {}): CommunityPost[] {
  const limit = Math.max(1, Math.min(100, opts.limit ?? 50));
  const rows = all<CommunityPostRow>(
    `${COMMUNITY_POST_SELECT}
      WHERE (? = 0 OR p.user_id = ?) AND ${POST_VISIBLE}
      ORDER BY p.created_at DESC
      LIMIT ?`,
    viewerId,
    opts.mine ? 1 : 0,
    viewerId,
    viewerId,
    limit,
  );
  return rows.map((r) => mapCommunityPost(r, viewerId)).filter((p): p is CommunityPost => p !== null);
}

export function getCommunityPost(viewerId: string, postId: string): CommunityPost | null {
  const row = get<CommunityPostRow>(`${COMMUNITY_POST_SELECT} WHERE p.id = ? AND ${POST_VISIBLE}`, viewerId, postId, viewerId);
  return row ? mapCommunityPost(row, viewerId) : null;
}

export function createCommunityPost(
  userId: string,
  input: { outfitId: string; caption: string; style: string; occasion: string },
): { post: CommunityPost; updated: boolean } | null {
  const outfit = getOutfit(userId, input.outfitId);
  if (!outfit || outfit.items.length === 0) return null;
  const caption = input.caption.trim();
  const style = (input.style || outfit.style || "").trim();
  const occasion = (input.occasion || outfit.occasion || "").trim();
  const existing = get<{ id: string }>("SELECT id FROM community_posts WHERE user_id = ? AND outfit_id = ?", userId, input.outfitId);
  if (existing) {
    run(
      "UPDATE community_posts SET caption = ?, style = ?, occasion = ?, created_at = ? WHERE id = ? AND user_id = ?",
      caption,
      style,
      occasion,
      nowIso(),
      existing.id,
      userId,
    );
    const post = getCommunityPost(userId, existing.id);
    return post ? { post, updated: true } : null;
  }
  const id = newId();
  const createdAt = nowIso();
  run(
    "INSERT INTO community_posts (id, user_id, outfit_id, caption, style, occasion, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    id,
    userId,
    input.outfitId,
    caption,
    style,
    occasion,
    createdAt,
  );
  outfit.items.forEach((item, index) => {
    run("INSERT OR IGNORE INTO community_post_items (post_id, item_id, position) VALUES (?, ?, ?)", id, item.id, index);
  });
  const post = getCommunityPost(userId, id);
  return post ? { post, updated: false } : null;
}

/** Removes a shared look with its reports and hide marks, including reports on its comments. */
function removeCommunityPostRow(postId: string): void {
  run("DELETE FROM community_reports WHERE target_type = 'post' AND target_id = ?", postId);
  run(
    "DELETE FROM community_reports WHERE target_type = 'comment' AND target_id IN (SELECT id FROM community_comments WHERE post_id = ?)",
    postId,
  );
  run("DELETE FROM community_hides WHERE target_type = 'post' AND target_id = ?", postId);
  run(
    "DELETE FROM community_hides WHERE target_type = 'comment' AND target_id IN (SELECT id FROM community_comments WHERE post_id = ?)",
    postId,
  );
  run("DELETE FROM community_posts WHERE id = ?", postId);
}

export function deleteCommunityPost(userId: string, postId: string): boolean {
  const mine = get<{ id: string }>("SELECT id FROM community_posts WHERE id = ? AND user_id = ?", postId, userId);
  if (!mine) return false;
  removeCommunityPostRow(postId);
  return true;
}

export function toggleCommunityLike(userId: string, postId: string): { liked: boolean; like_count: number } | null {
  if (!postVisibleTo(userId, postId)) return null;
  const mine = get<{ post_id: string }>("SELECT post_id FROM community_likes WHERE post_id = ? AND user_id = ?", postId, userId);
  if (mine) {
    run("DELETE FROM community_likes WHERE post_id = ? AND user_id = ?", postId, userId);
  } else {
    run("INSERT INTO community_likes (post_id, user_id, created_at) VALUES (?, ?, ?)", postId, userId, nowIso());
  }
  const count = get<{ n: number }>("SELECT COUNT(*) AS n FROM community_likes WHERE post_id = ?", postId);
  return { liked: !mine, like_count: Number(count?.n ?? 0) };
}

export function getCommunityComments(viewerId: string, postId: string): CommunityComment[] {
  const rows = all<{ id: string; post_id: string; body: string; created_at: string; user_id: string; author_name: string }>(
    `SELECT c.id, c.post_id, c.body, c.created_at, c.user_id, u.name AS author_name
       FROM community_comments c JOIN users u ON u.id = c.user_id
      WHERE c.post_id = ?
        AND ${COMMENT_REPORTS} < ${COMMUNITY_HIDE_AT}
        AND NOT EXISTS (SELECT 1 FROM community_hides h WHERE h.user_id = ? AND h.target_type = 'comment' AND h.target_id = c.id)
      ORDER BY c.created_at ASC LIMIT 100`,
    postId,
    viewerId,
  );
  return rows.map((r) => ({
    id: r.id,
    post_id: r.post_id,
    body: r.body,
    created_at: r.created_at,
    author: { name: communityAuthorName(r.author_name), isMe: r.user_id === viewerId },
    mine: r.user_id === viewerId,
  }));
}

export function addCommunityComment(userId: string, postId: string, body: string): CommunityComment | null {
  if (!postVisibleTo(userId, postId)) return null;
  const id = newId();
  run(
    "INSERT INTO community_comments (id, post_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
    id,
    postId,
    userId,
    body.trim(),
    nowIso(),
  );
  return getCommunityComments(userId, postId).find((c) => c.id === id) ?? null;
}

export function deleteCommunityComment(userId: string, postId: string, commentId: string): boolean {
  const removed = run("DELETE FROM community_comments WHERE id = ? AND post_id = ? AND user_id = ?", commentId, postId, userId).changes > 0;
  if (removed) {
    run("DELETE FROM community_reports WHERE target_type = 'comment' AND target_id = ?", commentId);
    run("DELETE FROM community_hides WHERE target_type = 'comment' AND target_id = ?", commentId);
  }
  return removed;
}

function communityTargetExists(targetType: ReportTargetType, targetId: string): boolean {
  if (targetType === "post") return !!get<{ id: string }>("SELECT id FROM community_posts WHERE id = ?", targetId);
  return !!get<{ id: string }>("SELECT id FROM community_comments WHERE id = ?", targetId);
}

/** Records one report per member per target. Returns hidden=true when the target reaches the auto-hide threshold. */
export function reportCommunityContent(
  reporterId: string,
  targetType: ReportTargetType,
  targetId: string,
  reason: string,
): { hidden: boolean } | null {
  if (!communityTargetExists(targetType, targetId)) return null;
  run(
    `INSERT INTO community_reports (id, reporter_id, target_type, target_id, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(reporter_id, target_type, target_id) DO UPDATE SET reason = excluded.reason, created_at = excluded.created_at`,
    newId(),
    reporterId,
    targetType,
    targetId,
    reason,
    nowIso(),
  );
  const count = get<{ n: number }>(
    "SELECT COUNT(DISTINCT reporter_id) AS n FROM community_reports WHERE target_type = ? AND target_id = ?",
    targetType,
    targetId,
  );
  return { hidden: Number(count?.n ?? 0) >= COMMUNITY_HIDE_AT };
}

/** Hides (or shows again) a post or comment for one member only. Other members are not affected. */
export function setCommunityHidden(
  viewerId: string,
  targetType: ReportTargetType,
  targetId: string,
  hide: boolean,
): { hidden: boolean } | null {
  if (!communityTargetExists(targetType, targetId)) return null;
  if (hide) {
    run(
      "INSERT OR IGNORE INTO community_hides (user_id, target_type, target_id, created_at) VALUES (?, ?, ?, ?)",
      viewerId,
      targetType,
      targetId,
      nowIso(),
    );
  } else {
    run("DELETE FROM community_hides WHERE user_id = ? AND target_type = ? AND target_id = ?", viewerId, targetType, targetId);
  }
  return { hidden: hide };
}

/** Image lookup for items that are visible on the Style Wall (shared in at least one post). */
export function getCommunityItemImages(itemId: string): { image_full: string | null; image_thumb: string | null } | undefined {
  return get<{ image_full: string | null; image_thumb: string | null }>(
    `SELECT i.image_full, i.image_thumb
       FROM community_post_items p JOIN clothing_items i ON i.id = p.item_id
      WHERE p.item_id = ? LIMIT 1`,
    itemId,
  );
}
