import { notFound, ok, unauthorized } from "@/lib/http";
import { publicProfileById } from "@/lib/mock/mappers";
import { listAchievements } from "@/lib/mock/stats-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const viewer = await currentUser();
  if (!viewer) return unauthorized();

  const { id } = await params;
  const profile = publicProfileById(id);
  if (!profile) return notFound("Пользователь не найден");

  return ok({
    profile,
    achievements: listAchievements(id).filter((item) => item.earned_at),
  });
}
