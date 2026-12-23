import { z } from "zod";
import { COLOR_NAMES, FITS, OCCASIONS, STYLES } from "@/lib/catalog";
import { assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { getProfile, updateProfile } from "@/lib/repo";

const ids = (arr: readonly { id: string }[]) => arr.map((x) => x.id) as [string, ...string[]];

const patchSchema = z
  .object({
    preferred_styles: z.array(z.enum(ids(STYLES))).max(6).optional(),
    favorite_colors: z.array(z.enum(ids(COLOR_NAMES.map((c) => ({ id: c }))))).max(10).optional(),
    avoided_colors: z.array(z.enum(ids(COLOR_NAMES.map((c) => ({ id: c }))))).max(10).optional(),
    preferred_fits: z.array(z.enum(FITS)).max(4).optional(),
    preferred_occasions: z.array(z.enum(ids(OCCASIONS))).max(6).optional(),
    inspiration: z.string().trim().max(600, "Keep inspiration notes under 600 characters.").optional(),
    city: z.string().trim().max(80, "City name is too long.").optional(),
  })
  .strict();

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ profile: getProfile(user.id) });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, patchSchema);
    if (Object.keys(body).length === 0) return ok({ profile: getProfile(user.id) });
    const profile = updateProfile(user.id, body);
    return ok({ profile });
  } catch (e) {
    return fail(e);
  }
}
