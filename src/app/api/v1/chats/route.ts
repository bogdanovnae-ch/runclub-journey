import { badRequest, ok, readJson, unauthorized } from "@/lib/http";
import { ensureDirectChat, listChats } from "@/lib/mock/social-repo";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return ok({ items: listChats(user.id) });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<{ type?: string; user_id?: string }>(request);
  if (!body?.user_id) {
    return badRequest("Для личного диалога укажите user_id");
  }

  const chat = ensureDirectChat(user.id, body.user_id);
  if (!chat) return badRequest("Не удалось создать диалог");

  return ok(chat, { status: 201 });
}
