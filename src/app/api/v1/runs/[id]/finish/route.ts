import { badRequest, notFound, ok, readJson, unauthorized } from "@/lib/http";
import { getActiveClub } from "@/lib/mock/clubs-repo";
import { finishRun, saveManualResult } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";
import type { FinishRunBody } from "@/types/api";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<FinishRunBody>(request);
  if (!body || !body.distance_m || !body.duration_sec) {
    return badRequest("Укажите distance_m и duration_sec");
  }

  const { id } = await params;
  const avgPace =
    body.avg_pace_sec_per_km ||
    Math.round(body.duration_sec / (body.distance_m / 1000));
  const finishBody = { ...body, avg_pace_sec_per_km: avgPace };

  if (id === "manual") {
    const club = getActiveClub(user.id);
    return ok(saveManualResult(user.id, finishBody, club?.id ?? null));
  }

  const result = finishRun(id, user.id, finishBody);

  if ("error" in result) return notFound("Пробежка не найдена");
  return ok(result);
}
