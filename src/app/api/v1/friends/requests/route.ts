import { badRequest, fail, ok, readJson, unauthorized } from "@/lib/http";
import {
  createFriendRequest,
  listIncomingRequests,
  listOutgoingRequests,
} from "@/lib/mock/friends-repo";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return ok({
    incoming: listIncomingRequests(user.id),
    outgoing: listOutgoingRequests(user.id),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<{ user_id?: string }>(request);
  if (!body?.user_id) return badRequest("Укажите user_id");

  const result = createFriendRequest(user.id, body.user_id);
  if ("error" in result) {
    const status = result.error === "USER_NOT_FOUND" ? 404 : 409;
    const messages: Record<typeof result.error, string> = {
      USER_NOT_FOUND: "Пользователь не найден",
      SELF_REQUEST: "Нельзя добавить в друзья себя",
      ALREADY_FRIENDS: "Вы уже друзья",
      REQUEST_EXISTS: "Заявка уже отправлена",
    };
    return fail(status, result.error, messages[result.error]);
  }

  return ok(result.request, { status: 201 });
}
