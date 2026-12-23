import { CATEGORIES } from "@/lib/catalog";
import { ApiError, assertSameOrigin, fail, ok, requireUser } from "@/lib/http";
import { MAX_IMAGE_BYTES } from "@/lib/image";
import { ingestUpload } from "@/lib/items-service";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { listItems } from "@/lib/repo";

const VALID_CATEGORIES: Set<string> = new Set(CATEGORIES.map((c) => c.id));

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const items = listItems(user.id, {
      q: url.searchParams.get("q") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      favorite: url.searchParams.get("favorite") === "1",
      sort: url.searchParams.get("sort") ?? undefined,
    });
    return ok({ items });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`upload:${user.id}`, 180, 60 * 60 * 1000);
    rateLimit(`upload-ip:${clientKey(req)}`, 240, 60 * 60 * 1000);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError(400, "Upload must be sent as multipart form data.", "bad_form");
    }
    const files = form.getAll("files").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (files.length === 0) throw new ApiError(400, "Choose at least one clothing photo to upload.", "no_files");
    if (files.length > 10) throw new ApiError(400, "Upload up to 10 photos at a time.", "too_many_files");

    const categoryRaw = String(form.get("category") ?? "").trim();
    const categoryHint = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : undefined;
    const nameHint = String(form.get("name") ?? "").trim().slice(0, 80);

    const results: unknown[] = [];
    for (const file of files) {
      const filename = file.name || "photo";
      try {
        if (file.size === 0) {
          results.push({ filename, status: "error", message: "This file is empty." });
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          results.push({ filename, status: "error", message: "This photo is larger than 12 MB." });
          continue;
        }
        if (file.type && !file.type.startsWith("image/")) {
          results.push({ filename, status: "error", message: "This file is not an image." });
          continue;
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await ingestUpload({
          userId: user.id,
          buffer,
          mime: file.type || "image/jpeg",
          originalName: filename,
          categoryHint,
          nameHint: files.length === 1 ? nameHint || undefined : undefined,
        });
        if (result.status === "duplicate") {
          results.push({
            filename,
            status: "duplicate",
            message: "This photo is already in your wardrobe.",
            existing: { id: result.existing.id, name: result.existing.name },
          });
        } else {
          results.push({ filename, status: "created", item: result.item, notice: result.notice });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "This photo could not be processed.";
        const status = typeof (err as { status?: number }).status === "number" ? (err as { status: number }).status : 500;
        if (status >= 500) console.error("[upload] failed:", err instanceof Error ? err.message : "unknown");
        results.push({ filename, status: "error", message });
      }
    }
    return ok({ results }, 201);
  } catch (e) {
    return fail(e);
  }
}
