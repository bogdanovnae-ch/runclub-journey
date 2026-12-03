import { numberParam, ok, unauthorized } from "@/lib/http";
import { listFeed } from "@/lib/mock/social-repo";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const limit = numberParam(new URL(request.url).searchParams, "limit") ?? 40;
  return ok({ items: listFeed(user.id, limit) });
}
