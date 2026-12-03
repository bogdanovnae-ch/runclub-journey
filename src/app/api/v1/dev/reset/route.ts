import { forbidden, ok } from "@/lib/http";
import { resetDb } from "@/lib/mock/store";
import { clearSessionCookie } from "@/lib/session";

/** Сброс mock-данных к сидам. Доступен только вне production. */
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return forbidden("Сброс данных недоступен в production");
  }

  resetDb();
  await clearSessionCookie();
  return ok({ ok: true });
}
