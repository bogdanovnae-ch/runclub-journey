import { fail, notFound, ok, unauthorized } from "@/lib/http";
import { joinClub } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = joinClub(id, user.id);
  if ("error" in result) {
    return result.error === "NOT_FOUND"
      ? notFound("Клуб не найден")
      : fail(409, result.error, "Вы уже участник клуба");
  }

  return ok(result.club);
}
