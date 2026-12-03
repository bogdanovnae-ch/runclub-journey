import { badRequest, numberParam, ok, unauthorized } from "@/lib/http";
import { geocoderConfigured, reverseGeocode } from "@/lib/yandex/geocode";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  const lat = numberParam(params, "lat");
  const lon = numberParam(params, "lon");
  if (lat == null || lon == null) {
    return badRequest("Укажите lat и lon");
  }

  const outcome = await reverseGeocode(lat, lon);
  return ok({
    item: outcome.items[0] ?? null,
    status: outcome.status,
    hint: outcome.hint,
    provider_configured: geocoderConfigured(),
  });
}
