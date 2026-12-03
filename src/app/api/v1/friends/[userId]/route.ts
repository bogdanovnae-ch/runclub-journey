import { notFound, ok, unauthorized } from "@/lib/http";
import { removeFriend } from "@/lib/mock/friends-repo";
import { currentUser } from "@/lib/session";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { userId } = await params;
  const removed = removeFriend(user.id, userId);
  if (!removed) return notFound("Связь не найдена");

  return ok({ ok: true });
}
