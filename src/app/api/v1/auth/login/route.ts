import { badRequest, fail, ok, readJson } from "@/lib/http";
import { authenticate, createSession } from "@/lib/mock/auth-repo";
import { mapMyProfile } from "@/lib/mock/mappers";
import { setSessionCookie } from "@/lib/session";

export async function POST(request: Request) {
  const body = await readJson<{ email?: string; password?: string }>(request);
  if (!body?.email || !body.password) {
    return badRequest("Укажите email и пароль");
  }

  const user = authenticate(body.email, body.password);
  if (!user) {
    return fail(401, "INVALID_CREDENTIALS", "Неверный email или пароль");
  }

  const token = createSession(user.id);
  await setSessionCookie(token);

  return ok({ user: mapMyProfile(user), access_token: token });
}
