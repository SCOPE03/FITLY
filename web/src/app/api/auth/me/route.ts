import { getCurrentUser } from "@/lib/auth";
import { getProfile } from "@/lib/repo";
import { fail, ok } from "@/lib/http";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return ok({ user: null, profile: null });
    return ok({ user, profile: getProfile(user.id) });
  } catch (e) {
    return fail(e);
  }
}
