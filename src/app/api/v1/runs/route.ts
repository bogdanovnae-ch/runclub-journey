import { badRequest, numberParam, ok, readJson, stringParam, unauthorized } from "@/lib/http";
import { createRun, listRuns } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";
import type { CreateRunBody } from "@/types/api";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  const runs = listRuns({
    viewerId: user.id,
    lat: numberParam(params, "lat"),
    lon: numberParam(params, "lon"),
    radiusM: numberParam(params, "radius_m"),
    from: stringParam(params, "from"),
    to: stringParam(params, "to"),
    paceMin: numberParam(params, "pace_min"),
    paceMax: numberParam(params, "pace_max"),
    clubId: stringParam(params, "club_id"),
    onlyMine: stringParam(params, "only_mine") === "true",
  });

  return ok({ items: runs });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<CreateRunBody>(request);
  if (!body?.title?.trim()) return badRequest("Укажите название пробежки");
  if (!body.start || !Number.isFinite(body.start.lat)) {
    return badRequest("Укажите точку старта");
  }
  if (!body.planned_start_at || Number.isNaN(Date.parse(body.planned_start_at))) {
    return badRequest("Укажите корректное время старта");
  }
  if (!body.pace_sec_per_km || body.pace_sec_per_km <= 0) {
    return badRequest("Укажите планируемый темп");
  }

  return ok(createRun(user.id, body), { status: 201 });
}
