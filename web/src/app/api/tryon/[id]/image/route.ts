import { fail, requireUser } from "@/lib/http";
import { get } from "@/lib/db";
import { readUpload } from "@/lib/image";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const row = get<{ image_file: string | null; status: string }>(
      "SELECT image_file, status FROM tryon_generations WHERE id = ? AND user_id = ?",
      id,
      user.id,
    );
    if (!row || row.status !== "done" || !row.image_file) return new Response("Not found", { status: 404 });
    const buffer = readUpload(row.image_file);
    if (!buffer) return new Response("Not found", { status: 404 });
    const ext = row.image_file.split(".").pop()?.toLowerCase();
    const type = ext === "jpg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": type,
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
