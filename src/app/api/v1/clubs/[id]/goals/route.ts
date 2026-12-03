import { badRequest, notFound, ok, readJson, unauthorized } from "@/lib/http";
import { createGoal, goalProgress, listGoals } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const goals = listGoals(id);
  return ok({
    items: goals,
    progress: goals
      .map((goal) => goalProgress(id, goal.id))
      .filter((item) => item !== null),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<{
    title?: string;
    target_km?: number;
    period_start?: string;
    period_end?: string;
    reward_note?: string;
  }>(request);

  if (!body?.title?.trim()) return badRequest("Укажите название цели");
  if (!body.target_km || body.target_km <= 0) {
    return badRequest("Укажите целевой километраж");
  }
  if (!body.period_start || !body.period_end) {
    return badRequest("Укажите период цели");
  }

  const { id } = await params;
  const goal = createGoal(id, {
    title: body.title,
    target_km: body.target_km,
    period_start: body.period_start,
    period_end: body.period_end,
    reward_note: body.reward_note ?? null,
  });
  if (!goal) return notFound("Клуб не найден");

  return ok(goal, { status: 201 });
}
