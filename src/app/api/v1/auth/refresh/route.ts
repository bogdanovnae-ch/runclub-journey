import { ok, unauthorized } from "@/lib/http";
import { rotateSession } from "@/lib/mock/auth-repo";
import { currentToken, setSessionCookie } from "@/lib/session";

export async function POST() {
  const token = rotateSession(await currentToken());
  if (!token) return unauthorized();

  await setSessionCookie(token);
  return ok({ access_token: token });
}
