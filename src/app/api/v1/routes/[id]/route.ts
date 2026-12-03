import { notFound, ok, unauthorized } from "@/lib/http";
import { getRoute } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const route = getRoute(id);
  if (!route) return notFound("Маршрут не найден");

  return ok(route);
}
