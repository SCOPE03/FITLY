import { fail, requireUser } from "@/lib/http";
import { readUpload } from "@/lib/image";
import { getCommunityItemImages } from "@/lib/repo";

type Params = { params: Promise<{ itemId: string }> };

/**
 * Serves a clothing photo that its owner chose to show on the Style Wall.
 * Only items that belong to at least one shared look are reachable, and only to signed-in members.
 */
export async function GET(req: Request, { params }: Params) {
  try {
    await requireUser();
    const { itemId } = await params;
    const row = getCommunityItemImages(itemId);
    if (!row) return new Response("Not found", { status: 404 });
    const variant = new URL(req.url).searchParams.get("v") === "full" ? "full" : "thumb";
    const file = variant === "full" ? row.image_full : row.image_thumb;
    if (!file) return new Response("Not found", { status: 404 });
    const buffer = readUpload(file);
    if (!buffer) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
