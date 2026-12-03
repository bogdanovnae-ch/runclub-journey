import { ok, unauthorized } from "@/lib/http";
import { listMembers } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  return ok({ items: listMembers(id) });
}
