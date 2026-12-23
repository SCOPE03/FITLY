import { countAiCallsToday, logAiUsage } from "./repo";
import type { AiMeta, AiStatus, ClothingItem, Profile, WeatherInfo } from "./types";
import type { PaletteEntry } from "./image";

export type AnalyzeResult = {
  provider: "gemini" | "local_cv";
  ai: boolean;
  aiConfigured: boolean;
  result?: {
    category?: string;
    name?: string;
    color_name?: string;
    color_hex?: string;
    secondary_colors?: string[];
    pattern?: string;
    material?: string;
    styles?: string[];
    seasons?: string[];
    warmth?: number;
    formality?: number;
    fit?: string;
    description?: string;
    matching_tips?: string;
    confidence?: number;
  };
  local: { palette: PaletteEntry[]; background_hex?: string; width: number; height: number };
  usage?: Usage;
  notice?: string;
};

export type Usage = {
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  cost_usd?: number;
};

export type StylistAiResult = {
  reply: string;
  outfits: { name: string; item_ids: string[]; reason?: string }[];
  usage?: Usage;
  model?: string;
};

export type TryOnAiResult = {
  image_base64: string;
  mime_type: string;
  usage?: Usage;
  model?: string;
};

function aiUrl(): string {
  return (process.env.AI_SERVICE_URL || "").replace(/\/$/, "");
}

export function aiDailyLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT ?? "100");
  return Number.isFinite(n) && n > 0 ? n : 100;
}

export function canUseAi(userId: string): { allowed: boolean; remaining: number; limit: number } {
  const limit = aiDailyLimit();
  const used = countAiCallsToday(userId);
  return { allowed: used < limit, remaining: Math.max(0, limit - used), limit };
}

export async function fetchAiHealth(): Promise<{ reachable: boolean; provider: string; configured: boolean; models: { vision?: string; chat?: string; image?: string } }> {
  const base = aiUrl();
  if (!base) return { reachable: false, provider: "none", configured: false, models: {} };
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    if (!res.ok) return { reachable: false, provider: "none", configured: false, models: {} };
    const data = (await res.json()) as { provider?: string; ai_configured?: boolean; models?: { vision?: string; chat?: string; image?: string } };
    return { reachable: true, provider: data.provider ?? "none", configured: !!data.ai_configured, models: data.models ?? {} };
  } catch {
    return { reachable: false, provider: "none", configured: false, models: {} };
  }
}

export async function getAiStatus(): Promise<AiStatus & { serviceReachable: boolean }> {
  const health = await fetchAiHealth();
  return {
    provider: health.configured ? "gemini" : "none",
    configured: health.configured,
    serviceReachable: health.reachable,
    visionModel: health.models.vision || process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash",
    chatModel: health.models.chat || process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
    imageModel: health.models.image || process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
    emailConfigured: !!process.env.RESEND_API_KEY,
    database: "sqlite-local",
    rustProcessor: !!process.env.RUST_PROCESSOR_URL,
  };
}

function logUsage(userId: string, operation: string, provider: string, fallbackModel: string, usage?: Usage): void {
  if (!usage) return;
  logAiUsage(userId, {
    provider,
    model: usage.model || fallbackModel,
    operation,
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    costUsd: usage.cost_usd ?? 0,
  });
}

export async function analyzeImageWithService(opts: {
  userId: string;
  buffer: Buffer;
  mime: string;
  categoryHint?: string;
}): Promise<AnalyzeResult | null> {
  const base = aiUrl();
  if (!base) return null;
  const quota = canUseAi(opts.userId);
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(opts.buffer)], { type: opts.mime || "image/jpeg" }), "clothing.jpg");
    if (opts.categoryHint) form.append("category_hint", opts.categoryHint);
    form.append("use_ai", quota.allowed ? "1" : "0");
    const res = await fetch(`${base}/analyze`, { method: "POST", body: form, signal: AbortSignal.timeout(30000) });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[ai] analyze failed:", res.status, text.slice(0, 200));
      return null;
    }
    const data = (await res.json()) as AnalyzeResult;
    if (data.result && data.provider === "gemini") logUsage(opts.userId, "analyze", "gemini", "gemini-vision", data.usage);
    if (!quota.allowed && data.provider !== "gemini") {
      data.notice = "Daily AI analysis limit reached — used local colour analysis instead.";
    }
    return data;
  } catch (e) {
    console.error("[ai] analyze service unreachable:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

export async function requestStylistAi(payload: {
  userId: string;
  message: string;
  wardrobe: ClothingItem[];
  profile: Profile;
  weather: WeatherInfo | null;
  recent: { name: string; item_names: string[] }[];
  count: number;
  ruleBasedDraft?: { name: string; item_ids: string[] }[];
}): Promise<StylistAiResult | null> {
  const base = aiUrl();
  if (!base) return null;
  if (!canUseAi(payload.userId).allowed) return null;
  try {
    const res = await fetch(`${base}/stylist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: payload.message,
        wardrobe: payload.wardrobe.map((i) => ({
          id: i.id,
          name: i.name,
          category: i.category,
          color: i.color_name,
          pattern: i.pattern,
          style: i.styles,
          seasons: i.seasons,
          warmth: i.warmth,
          formality: i.formality,
          fit: i.fit,
        })),
        preferences: {
          preferred_styles: payload.profile.preferred_styles,
          favorite_colors: payload.profile.favorite_colors,
          avoided_colors: payload.profile.avoided_colors,
          preferred_fits: payload.profile.preferred_fits,
          preferred_occasions: payload.profile.preferred_occasions,
          inspiration: payload.profile.inspiration,
        },
        weather: payload.weather
          ? { location: payload.weather.location, temperature: payload.weather.temperature, condition: payload.weather.condition, precipitation: payload.weather.precipitation, is_rain: payload.weather.isRain, season: payload.weather.season }
          : null,
        recent_outfits: payload.recent,
        requested_count: payload.count,
        draft_outfits: payload.ruleBasedDraft ?? [],
      }),
      signal: AbortSignal.timeout(35000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[ai] stylist failed:", res.status, text.slice(0, 200));
      return null;
    }
    const data = (await res.json()) as StylistAiResult;
    logUsage(payload.userId, "stylist", "gemini", "gemini-chat", data.usage);
    return data;
  } catch (e) {
    console.error("[ai] stylist service unreachable:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

export async function requestTryOnAi(payload: {
  userId: string;
  images: { mime: string; base64: string; label: string }[];
  prompt: string;
  preset: { gender: string; body: string; pose: string; background: string };
}): Promise<TryOnAiResult | null> {
  const base = aiUrl();
  if (!base) return null;
  if (!canUseAi(payload.userId).allowed) return null;
  try {
    const res = await fetch(`${base}/tryon`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: payload.images, prompt: payload.prompt, preset: payload.preset }),
      signal: AbortSignal.timeout(120000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[ai] tryon failed:", res.status, text.slice(0, 200));
      return null;
    }
    const data = (await res.json()) as TryOnAiResult;
    logUsage(payload.userId, "tryon", "gemini", "gemini-image", data.usage);
    return data;
  } catch (e) {
    console.error("[ai] tryon service unreachable:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

export function buildAiMeta(result: AnalyzeResult["result"], palette: PaletteEntry[]): AiMeta {
  const meta: AiMeta = {};
  if (result?.description) meta.description = result.description;
  if (result?.matching_tips) meta.matching_tips = result.matching_tips;
  if (result?.name) meta.vision_name = result.name;
  if (palette?.length) meta.palette = palette;
  return meta;
}
