import { notFound, ok, unauthorized } from "@/lib/http";
import { goalProgress } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; goalId: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id, goalId } = await params;
  const progress = goalProgress(id, goalId);
  if (!progress) return notFound("Цель не найдена");

  return ok(progress);
}
