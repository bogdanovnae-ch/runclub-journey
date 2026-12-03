import { badRequest, ok, readJson, unauthorized } from "@/lib/http";
import { currentUser } from "@/lib/session";
import { buildRoute } from "@/lib/yandex/routing";
import type { MapsRouteRequest } from "@/types/api";

/**
 * Прокси построения маршрута через Яндекс.
 * Ключ Router API остаётся на сервере (docs/API.md, раздел 12).
 */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<MapsRouteRequest>(request);
  if (!body?.from || !body.to) {
    return badRequest("Укажите точки from и to");
  }

  const isCoords = (value: unknown) =>
    typeof value === "object" &&
    value !== null &&
    Number.isFinite((value as { lat?: number }).lat) &&
    Number.isFinite((value as { lon?: number }).lon);

  if (!isCoords(body.from) || !isCoords(body.to)) {
    return badRequest("Некорректные координаты");
  }

  const route = await buildRoute({
    from: body.from,
    to: body.to,
    waypoints: (body.waypoints ?? []).filter(isCoords),
    mode: body.mode ?? "pedestrian",
  });

  return ok(route);
}
