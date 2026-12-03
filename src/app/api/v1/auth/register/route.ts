import { badRequest, fail, ok, readJson } from "@/lib/http";
import {
  createSession,
  findUserByEmail,
  registerUser,
  type RegisterInput,
} from "@/lib/mock/auth-repo";
import { mapMyProfile } from "@/lib/mock/mappers";
import { setSessionCookie } from "@/lib/session";

export async function POST(request: Request) {
  const body = await readJson<RegisterInput>(request);
  if (!body?.email || !body.password || !body.display_name) {
    return badRequest("Укажите email, пароль и имя");
  }
  if (body.password.length < 6) {
    return badRequest("Пароль должен быть не короче 6 символов");
  }
  if (findUserByEmail(body.email)) {
    return fail(409, "EMAIL_TAKEN", "Этот email уже зарегистрирован");
  }

  const user = registerUser(body);
  const token = createSession(user.id);
  await setSessionCookie(token);

  return ok({ user: mapMyProfile(user), access_token: token }, { status: 201 });
}
