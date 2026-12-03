import { notFound, ok, unauthorized } from "@/lib/http";
import { getRun } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const run = getRun(id, user.id);
  if (!run) return notFound("Пробежка не найдена");

  return ok(run);
}
