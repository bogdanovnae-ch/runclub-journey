import { forbidden, notFound, ok, unauthorized } from "@/lib/http";
import { respondToRequest } from "@/lib/mock/friends-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = respondToRequest(id, user.id, false);
  if ("error" in result) {
    return result.error === "NOT_FOUND" ? notFound("Заявка не найдена") : forbidden();
  }

  return ok(result.request);
}
