import { ok, readJson, unauthorized } from "@/lib/http";
import { startLive } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";
import type { LiveStartBody } from "@/types/api";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = (await readJson<LiveStartBody>(request)) ?? {};
  return ok(startLive(user.id, body));
}
