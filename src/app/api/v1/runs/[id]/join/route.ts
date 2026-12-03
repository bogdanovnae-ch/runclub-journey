import { fail, forbidden, notFound, ok, unauthorized } from "@/lib/http";
import { joinRun } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = joinRun(id, user.id);

  if ("error" in result) {
    switch (result.error) {
      case "NOT_FOUND":
        return notFound("Пробежка не найдена");
      case "FORBIDDEN":
        return forbidden("Пробежка недоступна");
      default:
        return fail(409, "ALREADY_JOINED", "Вы уже участвуете в этой пробежке");
    }
  }

  return ok(result.run);
}
