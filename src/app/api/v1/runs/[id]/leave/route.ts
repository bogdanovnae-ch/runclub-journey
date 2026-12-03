import { notFound, ok, unauthorized } from "@/lib/http";
import { leaveRun } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = leaveRun(id, user.id);
  if ("error" in result) return notFound("Пробежка не найдена");

  return ok(result.run);
}
