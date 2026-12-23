import { ApiError, fail, ok, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { getProfile } from "@/lib/repo";
import { getWeather } from "@/lib/weather";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    rateLimit(`weather:${user.id}`, 90, 60 * 60 * 1000);
    const url = new URL(req.url);
    const lat = url.searchParams.get("lat");
    const lon = url.searchParams.get("lon");
    const cityParam = (url.searchParams.get("city") ?? "").trim();
    const profile = getProfile(user.id);
    const city = cityParam || profile.city;

    try {
      if (lat && lon && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
        const weather = await getWeather({
          latitude: Math.max(-90, Math.min(90, Number(lat))),
          longitude: Math.max(-180, Math.min(180, Number(lon))),
          label: cityParam || "your location",
        });
        return ok({ weather });
      }
      if (!city) {
        throw new ApiError(400, "Add your city in Fashion Profile or share your location to get live weather.", "no_city");
      }
      if (city.length > 80) throw new ApiError(400, "City name is too long.", "bad_city");
      const weather = await getWeather({ city });
      return ok({ weather });
    } catch (e) {
      if (e instanceof ApiError) throw e;
      const message = e instanceof Error ? e.message : "The weather service is not reachable right now.";
      throw new ApiError(502, message, "weather_unavailable");
    }
  } catch (e) {
    return fail(e);
  }
}
