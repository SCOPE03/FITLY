import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { MODEL_PRESETS, categoryLabel } from "@/lib/catalog";
import { canUseAi, getAiStatus, requestTryOnAi } from "@/lib/ai";
import { all, newId, nowIso, run, uploadsDir } from "@/lib/db";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { readUpload } from "@/lib/image";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getItemRow, getOutfit } from "@/lib/repo";

const tuple = <T extends readonly string[]>(arr: T) => arr as unknown as [string, ...string[]];

const schema = z.object({
  outfitId: z.string().min(1, "Pick an outfit first."),
  preset: z.object({
    gender: z.enum(tuple(MODEL_PRESETS.gender)),
    body: z.enum(tuple(MODEL_PRESETS.body)),
    pose: z.enum(tuple(MODEL_PRESETS.pose)),
    background: z.enum(tuple(MODEL_PRESETS.background)),
  }),
});

export type TryOnRecord = {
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

export async function GET() {
  try {
    const user = await requireUser();
    const rows = all<{
      id: string; outfit_id: string | null; outfit_name: string | null; status: string; provider: string;
      model: string; preset: string; image_file: string | null; error: string; created_at: string;
    }>(
      `SELECT t.id, t.outfit_id, o.name AS outfit_name, t.status, t.provider, t.model, t.preset, t.image_file, t.error, t.created_at
         FROM tryon_generations t LEFT JOIN outfits o ON o.id = t.outfit_id
        WHERE t.user_id = ? ORDER BY t.created_at DESC LIMIT 20`,
      user.id,
    );
    const generations: TryOnRecord[] = rows.map((r) => ({
      id: r.id,
      outfitId: r.outfit_id,
      outfitName: r.outfit_name,
      status: r.status,
      provider: r.provider,
      model: r.model,
      preset: JSON.parse(r.preset || "{}") as Record<string, string>,
      imageUrl: r.status === "done" && r.image_file ? `/api/tryon/${r.id}/image` : null,
      error: r.error,
      createdAt: r.created_at,
    }));
    return ok({ generations });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`tryon-ip:${clientKey(req)}`, 30, 60 * 60 * 1000);
    rateLimit(`tryon:${user.id}`, 12, 60 * 60 * 1000);
    const body = await readJson(req, schema);

    const status = await getAiStatus();
    if (!status.configured || !status.serviceReachable) {
      throw new ApiError(
        503,
        status.serviceReachable
          ? "Virtual try-on needs a Gemini API key on the AI service. Add GEMINI_API_KEY, restart the AI service, and try again. Meanwhile, Mode A shows your real clothes combined."
          : "The AI service is not reachable. Start the Python AI service to use virtual try-on. Mode A still shows your real clothes combined.",
        "ai_not_configured",
      );
    }
    const quota = canUseAi(user.id);
    if (!quota.allowed) throw new ApiError(429, `Daily AI limit reached (${quota.limit} calls). Try again tomorrow.`, "quota");

    const outfit = getOutfit(user.id, body.outfitId);
    if (!outfit) throw new ApiError(404, "Outfit not found.", "not_found");

    const images: { mime: string; base64: string; label: string }[] = [];
    for (const item of outfit.items) {
      if (images.length >= 5) break;
      if (!item.has_image) continue;
      const row = getItemRow(user.id, item.id);
      if (!row?.image_full) continue;
      const buf = readUpload(row.image_full);
      if (!buf) continue;
      images.push({ mime: "image/webp", base64: buf.toString("base64"), label: `${item.name} — ${categoryLabel(item.category)} (${item.color_name})` });
    }
    if (images.length === 0) throw new ApiError(400, "This outfit has no clothing photos to work from. Add photos to your items first.", "no_images");

    const id = newId();
    const created = nowIso();
    run(
      "INSERT INTO tryon_generations (id, user_id, outfit_id, preset, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
      id,
      user.id,
      outfit.id,
      JSON.stringify(body.preset),
      created,
    );

    const prompt = `Create a high-resolution, full-body fashion photograph for a virtual try-on preview.
Subject: a ${body.preset.gender} model with a ${body.preset.body} build, ${body.preset.pose}, in a ${body.preset.background} setting.
The model wears exactly the garments shown in the attached reference images, matching their real colours, patterns, materials and recognisable design details as closely as possible: ${images.map((i) => i.label).join("; ")}.
Use only these garments; do not add extra logos, text or new clothing pieces. Natural editorial lighting, head to toe visible, clean composition.`;

    const result = await requestTryOnAi({ userId: user.id, images, prompt, preset: body.preset });
    if (!result || !result.image_base64) {
      run("UPDATE tryon_generations SET status = 'failed', error = ? WHERE id = ? AND user_id = ?", "The image model did not return a preview.", id, user.id);
      throw new ApiError(502, "The image model did not return a preview. This can happen when the model refuses the prompt or Gemini is busy. Try again.", "tryon_failed");
    }

    let buffer: Buffer;
    try {
      buffer = Buffer.from(result.image_base64, "base64");
    } catch {
      throw new ApiError(502, "The image model returned unreadable image data.", "tryon_failed");
    }
    if (buffer.length === 0 || buffer.length > 20 * 1024 * 1024) {
      throw new ApiError(502, "The image model returned an unusable image.", "tryon_failed");
    }
    const ext = result.mime_type === "image/jpeg" ? "jpg" : result.mime_type === "image/webp" ? "webp" : "png";
    const relFile = `${user.id}/tryon-${id}.${ext}`;
    const dir = path.join(uploadsDir(), user.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir(), relFile), buffer);

    run(
      "UPDATE tryon_generations SET status = 'done', provider = ?, model = ?, image_file = ?, error = '' WHERE id = ? AND user_id = ?",
      "gemini",
      result.model ?? status.imageModel,
      relFile,
      id,
      user.id,
    );

    const generation: TryOnRecord = {
      id,
      outfitId: outfit.id,
      outfitName: outfit.name,
      status: "done",
      provider: "gemini",
      model: result.model ?? status.imageModel,
      preset: body.preset,
      imageUrl: `/api/tryon/${id}/image`,
      error: "",
      createdAt: created,
    };
    return ok({ generation }, 201);
  } catch (e) {
    return fail(e);
  }
}
