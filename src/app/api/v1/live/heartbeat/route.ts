import { badRequest, fail, ok, readJson, unauthorized } from "@/lib/http";
import { heartbeat, liveStateFor } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";
import type { LiveHeartbeatBody } from "@/types/api";

export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<LiveHeartbeatBody>(request);
  if (!body || !Number.isFinite(body.lat) || !Number.isFinite(body.lon)) {
    return badRequest("Укажите lat и lon");
  }

  const result = heartbeat(user.id, body);
  if ("error" in result) {
    switch (result.error) {
      case "LIVE_SESSION_REQUIRED":
        return fail(409, result.error, "Включите режим «Я бегу»");
      case "HEARTBEAT_RATE_LIMIT":
        return fail(429, result.error, "Слишком частые обновления позиции");
      default:
        return fail(
          400,
          result.error,
          "Позиция отклонена: слишком большой скачок координат",
        );
    }
  }

  return ok(liveStateFor(user.id));
}
