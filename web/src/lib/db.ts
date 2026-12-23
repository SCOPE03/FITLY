import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Local SQLite database used by the running app.
 *
 * The schema mirrors supabase/migrations/0001_init.sql (PostgreSQL + RLS). The runtime uses
 * node:sqlite so the product works without external credentials; see docs/INTEGRATIONS.md.
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  preferred_styles TEXT NOT NULL DEFAULT '[]',
  favorite_colors TEXT NOT NULL DEFAULT '[]',
  avoided_colors TEXT NOT NULL DEFAULT '[]',
  preferred_fits TEXT NOT NULL DEFAULT '[]',
  preferred_occasions TEXT NOT NULL DEFAULT '[]',
  inspiration TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clothing_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  color_name TEXT NOT NULL DEFAULT 'grey',
  color_hex TEXT NOT NULL DEFAULT '#8a8f98',
  secondary_colors TEXT NOT NULL DEFAULT '[]',
  pattern TEXT NOT NULL DEFAULT 'solid',
  material TEXT NOT NULL DEFAULT 'unknown',
  styles TEXT NOT NULL DEFAULT '[]',
  seasons TEXT NOT NULL DEFAULT '[]',
  warmth REAL NOT NULL DEFAULT 3,
  formality REAL NOT NULL DEFAULT 2.5,
  fit TEXT NOT NULL DEFAULT 'regular',
  notes TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0,
  wear_count INTEGER NOT NULL DEFAULT 0,
  last_worn_at TEXT,
  analysis_source TEXT NOT NULL DEFAULT 'category_prior',
  analysis_provider TEXT NOT NULL DEFAULT '',
  ai_confidence REAL,
  ai_meta TEXT NOT NULL DEFAULT '{}',
  image_hash TEXT,
  image_full TEXT,
  image_thumb TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_user ON clothing_items(user_id);
CREATE INDEX IF NOT EXISTS idx_items_user_category ON clothing_items(user_id, category);

CREATE TABLE IF NOT EXISTS outfits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  item_ids TEXT NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  breakdown TEXT NOT NULL DEFAULT '{}',
  explanation TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL DEFAULT '',
  occasion TEXT NOT NULL DEFAULT '',
  season TEXT NOT NULL DEFAULT '',
  weather TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'generator',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outfits_user ON outfits(user_id);

CREATE TABLE IF NOT EXISTS saved_outfits (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  saved_at TEXT NOT NULL,
  PRIMARY KEY (user_id, outfit_id)
);

CREATE TABLE IF NOT EXISTS outfit_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_user ON outfit_feedback(user_id);

CREATE TABLE IF NOT EXISTS outfit_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  worn_on TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_history_user_date ON outfit_history(user_id, worn_on);

CREATE TABLE IF NOT EXISTS calendar_plan (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  occasion TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS daily_recommendations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_outfits (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  PRIMARY KEY (collection_id, outfit_id)
);

CREATE TABLE IF NOT EXISTS stylist_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  outfits TEXT NOT NULL DEFAULT '[]',
  meta TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stylist_user ON stylist_messages(user_id, created_at);

CREATE TABLE IF NOT EXISTS tryon_generations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  outfit_id TEXT,
  preset TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  image_file TEXT,
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tryon_user ON tryon_generations(user_id, created_at);

CREATE TABLE IF NOT EXISTS ai_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  operation TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created ON ai_usage(user_id, created_at);

CREATE TABLE IF NOT EXISTS weather_cache (
  location_key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

-- Style Wall: looks that members choose to share publicly from their own wardrobe.
CREATE TABLE IF NOT EXISTS community_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  outfit_id TEXT,
  caption TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL DEFAULT '',
  occasion TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_community_created ON community_posts(created_at DESC);

CREATE TABLE IF NOT EXISTS community_post_items (
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES clothing_items(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, item_id)
);
CREATE INDEX IF NOT EXISTS idx_community_post_items_item ON community_post_items(item_id);

CREATE TABLE IF NOT EXISTS community_likes (
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS community_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_community_comments_post ON community_comments(post_id, created_at);

-- Safety: one report per member per post or comment. Three different reporters hide the content.
CREATE TABLE IF NOT EXISTS community_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_community_reports_target ON community_reports(target_type, target_id);

-- Safety: a member can hide any post or comment from their own view.
CREATE TABLE IF NOT EXISTS community_hides (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment')),
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_type, target_id)
);
`;

type GlobalWithDb = typeof globalThis & { __fitlyDb?: DatabaseSync };
const g = globalThis as GlobalWithDb;

export function dataDir(): string {
  const dir = process.env.FITLY_DATA_DIR || "./data";
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

export function uploadsDir(): string {
  return path.join(dataDir(), "uploads");
}

export function getDb(): DatabaseSync {
  if (g.__fitlyDb) return g.__fitlyDb;
  fs.mkdirSync(uploadsDir(), { recursive: true });
  const db = new DatabaseSync(path.join(dataDir(), "fitly.db"));
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  g.__fitlyDb = db;
  return db;
}

export type SqlValue = string | number | null | Uint8Array;

export function all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): T[] {
  return getDb().prepare(sql).all(...params) as unknown as T[];
}

export function get<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): T | undefined {
  return getDb().prepare(sql).get(...params) as unknown as T | undefined;
}

export function run(sql: string, ...params: SqlValue[]): { changes: number; lastInsertRowid: number } {
  const result = getDb().prepare(sql).run(...params);
  return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
