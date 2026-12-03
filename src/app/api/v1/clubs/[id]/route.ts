import { notFound, ok, unauthorized } from "@/lib/http";
import {
  getClub,
  goalProgress,
  listGoals,
  listMembers,
} from "@/lib/mock/clubs-repo";
import { listRuns } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const club = getClub(id, user.id);
  if (!club) return notFound("Клуб не найден");

  const goals = listGoals(id);
  return ok({
    club,
    members: listMembers(id),
    goals,
    goals_progress: goals
      .map((goal) => goalProgress(id, goal.id))
      .filter((item) => item !== null),
    runs: listRuns({ viewerId: user.id, clubId: id }),
  });
}
