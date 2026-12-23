import { get, run } from "../db";
import {
  createOutfit,
  getDailyRecommendation,
  getLearnedPreferences,
  getProfile,
  listItems,
  recentOutfitKeys,
  saveDailyRecommendation,
} from "../repo";
import { getWeather } from "../weather";
import { seasonForDate } from "../catalog";
import type { Outfit, WeatherInfo } from "../types";
import {
  StylingError,
  buildCandidate,
  buildStylingContext,
  evaluateOutfit,
  generateOutfits,
  weatherInputFromInfo,
  type OutfitCandidate,
} from "./engine";

export function todayStr(date = new Date()): string {
  return date.toLocaleDateString("en-CA");
}

export async function weatherForUserCity(city: string): Promise<WeatherInfo | null> {
  if (!city || !city.trim()) return null;
  try {
    return await getWeather({ city });
  } catch {
    return null;
  }
}

/** Removes stale, unsaved generated outfits so the table does not grow without limit. */
export function cleanupStaleOutfits(userId: string): void {
  const cutoff = new Date(Date.now() - 3 * 86400000).toISOString();
  run(
    `DELETE FROM outfits
      WHERE user_id = ? AND source IN ('generator', 'stylist') AND created_at < ?
        AND id NOT IN (SELECT outfit_id FROM saved_outfits)
        AND id NOT IN (SELECT outfit_id FROM outfit_history)
        AND id NOT IN (SELECT outfit_id FROM calendar_plan)
        AND id NOT IN (SELECT outfit_id FROM daily_recommendations)
        AND id NOT IN (SELECT outfit_id FROM collection_outfits)`,
    userId,
    cutoff,
  );
}

export function persistCandidates(userId: string, candidates: OutfitCandidate[], source: string): Outfit[] {
  return candidates.map((c) =>
    createOutfit(userId, {
      name: c.name,
      description: c.description,
      itemIds: c.itemIds,
      score: c.score,
      breakdown: c.breakdown,
      explanation: c.explanation,
      style: c.style,
      occasion: c.occasion,
      season: c.season,
      weather: c.weather,
      source,
    }),
  );
}

export type GenerateRequestInput = {
  style?: string;
  occasion?: string;
  season?: string;
  colors?: string[];
  anchorItemId?: string;
  count?: number;
};

export async function generateForUser(
  userId: string,
  input: GenerateRequestInput,
): Promise<{ outfits: Outfit[]; weather: WeatherInfo | null; season: string; aiConfigured: boolean }> {
  const items = listItems(userId);
  const profile = getProfile(userId);
  const learned = getLearnedPreferences(userId);
  const weather = await weatherForUserCity(profile.city);
  const season = input.season || weather?.season || seasonForDate();
  const ctx = buildStylingContext({
    style: input.style,
    occasion: input.occasion,
    season,
    weather: weatherInputFromInfo(weather),
    profile,
    learned,
  });
  if (input.colors?.length) ctx.preferredColors = input.colors;

  cleanupStaleOutfits(userId);
  const candidates = generateOutfits(items, ctx, {
    anchorItemId: input.anchorItemId,
    count: input.count ?? 4,
    recentKeys: recentOutfitKeys(userId, 5),
  });
  return {
    outfits: persistCandidates(userId, candidates, "generator"),
    weather,
    season,
    aiConfigured: false,
  };
}

export async function getOrRefreshDaily(
  userId: string,
  refresh = false,
): Promise<{ outfit: Outfit | null; weather: WeatherInfo | null; error?: string; season: string }> {
  const date = todayStr();
  const profile = getProfile(userId);
  const weather = await weatherForUserCity(profile.city);
  const season = weather?.season || seasonForDate();
  if (!refresh) {
    const existing = getDailyRecommendation(userId, date);
    if (existing) return { outfit: existing, weather, season };
  }

  const items = listItems(userId);
  const learned = getLearnedPreferences(userId);
  const existing = getDailyRecommendation(userId, date);
  const recentKeys = recentOutfitKeys(userId, 7);
  if (existing) recentKeys.push([...existing.item_ids].sort().join("|"));

  const ctx = buildStylingContext({
    occasion: profile.preferred_occasions[0] ?? "everyday",
    season,
    weather: weatherInputFromInfo(weather),
    profile,
    learned,
  });

  try {
    cleanupStaleOutfits(userId);
    const candidates = generateOutfits(items, ctx, { count: 1, recentKeys });
    const outfit = createOutfit(userId, {
      name: candidates[0].name,
      description: candidates[0].description,
      itemIds: candidates[0].itemIds,
      score: candidates[0].score,
      breakdown: candidates[0].breakdown,
      explanation: candidates[0].explanation,
      style: candidates[0].style,
      occasion: candidates[0].occasion,
      season: candidates[0].season,
      weather: candidates[0].weather,
      source: "daily",
    });
    saveDailyRecommendation(userId, date, outfit.id);
    return { outfit, weather, season };
  } catch (e) {
    if (e instanceof StylingError) return { outfit: null, weather, season, error: e.message };
    throw e;
  }
}

export function reevaluateWithContext(
  userId: string,
  itemIds: string[],
  opts: { style?: string; occasion?: string; season?: string; anchorItemId?: string; colors?: string[] },
): OutfitCandidate {
  const all = listItems(userId);
  const items = itemIds.map((id) => all.find((i) => i.id === id)).filter((i): i is (typeof all)[number] => !!i);
  if (items.length !== itemIds.length) throw new StylingError("One or more items are not in your wardrobe.");
  const profile = getProfile(userId);
  const learned = getLearnedPreferences(userId);
  const ctx = buildStylingContext({
    style: opts.style,
    occasion: opts.occasion,
    season: opts.season || seasonForDate(),
    weather: null,
    profile,
    learned,
  });
  if (opts.colors?.length) ctx.preferredColors = opts.colors;
  const evaluated = evaluateOutfit(items, ctx);
  const key = items.map((i) => i.id).sort().join("|");
  return buildCandidate(items, key, evaluated, ctx);
}

export function hasUnusedOutfitId(userId: string, id: string): boolean {
  return !!get<{ id: string }>("SELECT id FROM outfits WHERE id = ? AND user_id = ?", id, userId);
}

export { StylingError };
