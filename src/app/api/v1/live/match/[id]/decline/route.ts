import { forbidden, notFound, ok, unauthorized } from "@/lib/http";
import { liveStateFor, respondMatch } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = respondMatch(id, user.id, false);
  if ("error" in result) {
    return result.error === "NOT_FOUND"
      ? notFound("Приглашение не найдено")
      : forbidden();
  }

  return ok({ match: result.match, state: liveStateFor(user.id) });
}
