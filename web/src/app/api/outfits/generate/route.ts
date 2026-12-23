import { z } from "zod";
import { OCCASIONS, SEASONS, STYLES, COLOR_NAMES } from "@/lib/catalog";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { StylingError, generateForUser } from "@/lib/styling/service";

const ids = (arr: readonly { id: string }[]) => arr.map((x) => x.id) as [string, ...string[]];

const schema = z.object({
  style: z.enum(ids(STYLES)).optional(),
  occasion: z.enum(ids(OCCASIONS)).optional(),
  season: z.enum(ids(SEASONS)).optional(),
  colors: z.array(z.enum(ids(COLOR_NAMES.map((c) => ({ id: c }))))).max(6).optional(),
  anchorItemId: z.string().max(64).optional(),
  count: z.number().int().min(1).max(10).optional(),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`generate:${user.id}`, 90, 60 * 60 * 1000);
    const body = await readJson(req, schema);
    try {
      const result = await generateForUser(user.id, body);
      return ok({ outfits: result.outfits, weather: result.weather, season: result.season });
    } catch (e) {
      if (e instanceof StylingError) throw new ApiError(422, e.message, "styling");
      throw e;
    }
  } catch (e) {
    return fail(e);
  }
}
