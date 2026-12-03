import { badRequest, numberParam, ok, unauthorized } from "@/lib/http";
import { listNearbyUsers } from "@/lib/mock/users-repo";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  const lat = numberParam(params, "lat") ?? user.home.lat;
  const lon = numberParam(params, "lon") ?? user.home.lon;
  const radiusM = numberParam(params, "radius_m") ?? 2000;

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return badRequest("Некорректные координаты");
  }

  const users = listNearbyUsers({
    viewerId: user.id,
    lat,
    lon,
    radiusM,
    paceMin: numberParam(params, "pace_min"),
    paceMax: numberParam(params, "pace_max"),
  });

  return ok({ items: users, center: { lat, lon }, radius_m: radiusM });
}
