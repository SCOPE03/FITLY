import { fail, requireUser } from "@/lib/http";
import { readUpload } from "@/lib/image";
import { getItemRow } from "@/lib/repo";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const row = getItemRow(user.id, id);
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
