import { badRequest, numberParam, ok, stringParam, unauthorized } from "@/lib/http";
import { geocode, geocoderConfigured } from "@/lib/yandex/geocode";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  const text = stringParam(params, "text");
  if (!text) return badRequest("Укажите параметр text");

  const lat = numberParam(params, "lat");
  const lon = numberParam(params, "lon");

  const outcome = await geocode(text, {
    limit: numberParam(params, "limit") ?? 5,
    near: lat != null && lon != null ? { lat, lon } : undefined,
  });

  return ok({
    items: outcome.items,
    status: outcome.status,
    hint: outcome.hint,
    provider_configured: geocoderConfigured(),
  });
}
