import { notFound, ok, unauthorized } from "@/lib/http";
import { leaveClub } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const result = leaveClub(id, user.id);
  if ("error" in result) return notFound("Клуб не найден");

  return ok(result.club);
}
