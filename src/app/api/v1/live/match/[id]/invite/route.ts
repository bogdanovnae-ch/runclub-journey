import { fail, notFound, ok, unauthorized } from "@/lib/http";
import { inviteMatch, liveStateFor } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";

/** Здесь [id] — идентификатор пользователя, которого приглашают (docs/API.md). */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = inviteMatch(user.id, id);

  if ("error" in result) {
    switch (result.error) {
      case "USER_NOT_FOUND":
        return notFound("Пользователь не найден");
      case "LIVE_SESSION_REQUIRED":
        return fail(409, result.error, "Включите режим «Я бегу»");
      case "TARGET_NOT_LIVE":
        return fail(
          409,
          result.error,
          "Бегун вне радиуса или больше не в режиме пробежки",
        );
      default:
        return fail(409, result.error, "Приглашение уже отправлено");
    }
  }

  return ok({ match: result.match, state: liveStateFor(user.id) }, { status: 201 });
}
