import { ok, unauthorized } from "@/lib/http";
import { liveStateFor, stopLive } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";

export async function POST() {
  const user = await currentUser();
  if (!user) return unauthorized();

  stopLive(user.id);
  return ok(liveStateFor(user.id));
}
