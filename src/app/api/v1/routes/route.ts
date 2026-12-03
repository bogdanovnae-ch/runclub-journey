import { badRequest, ok, readJson, unauthorized } from "@/lib/http";
import { createRoute, type CreateRouteInput } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<CreateRouteInput>(request);
  if (!body?.start || !Number.isFinite(body.start.lat)) {
    return badRequest("Укажите точку старта");
  }

  return ok(createRoute(user.id, body), { status: 201 });
}
