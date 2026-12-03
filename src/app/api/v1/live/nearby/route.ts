import { ok, unauthorized } from "@/lib/http";
import { liveStateFor } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";

/**
 * Состояние «Живого каравана»: своя сессия, кандидаты рядом и приглашения.
 * Клиент опрашивает эндпоинт каждые 3–5 секунд.
 */
export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return ok(liveStateFor(user.id));
}
