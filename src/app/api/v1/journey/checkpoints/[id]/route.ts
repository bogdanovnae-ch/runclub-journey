import { notFound, ok, unauthorized } from "@/lib/http";
import {
  demoDistanceFromParam,
  getCheckpointCard,
} from "@/lib/mock/journey-repo";
import { currentUser } from "@/lib/session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const demoDistanceM = demoDistanceFromParam(
    new URL(request.url).searchParams.get("demo_km") ?? undefined,
  );
  const card = getCheckpointCard(user.id, id, { demoDistanceM });
  if (!card) return notFound("Точка не найдена");

  return ok(card);
}
