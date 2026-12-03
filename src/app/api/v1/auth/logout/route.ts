import { ok } from "@/lib/http";
import { deleteSession } from "@/lib/mock/auth-repo";
import { clearSessionCookie, currentToken } from "@/lib/session";

export async function POST() {
  deleteSession(await currentToken());
  await clearSessionCookie();
  return ok({ ok: true });
}
