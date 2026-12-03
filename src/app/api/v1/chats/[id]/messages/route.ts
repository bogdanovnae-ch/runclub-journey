import { badRequest, notFound, ok, readJson, stringParam, unauthorized } from "@/lib/http";
import { getChat, listMessages, postMessage } from "@/lib/mock/social-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const afterId = stringParam(new URL(request.url).searchParams, "after_id");
  const messages = listMessages(id, user.id, afterId);
  if (messages === null) return notFound("Чат не найден");

  return ok({ items: messages, chat: getChat(id, user.id) });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<{ text?: string }>(request);
  if (!body?.text?.trim()) return badRequest("Сообщение не может быть пустым");

  const { id } = await params;
  const message = postMessage(id, user.id, body.text);
  if (!message) return notFound("Чат не найден");

  return ok(message, { status: 201 });
}
