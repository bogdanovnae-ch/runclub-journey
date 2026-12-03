import { ok, unauthorized } from "@/lib/http";
import { listAchievements } from "@/lib/mock/stats-repo";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return ok({ items: listAchievements(user.id) });
}
