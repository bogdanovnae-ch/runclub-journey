import { ok, unauthorized } from "@/lib/http";
import {
  demoDistanceFromParam,
  getJourneyState,
} from "@/lib/mock/journey-repo";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const demoDistanceM = demoDistanceFromParam(
    new URL(request.url).searchParams.get("demo_km") ?? undefined,
  );

  return ok(getJourneyState(user.id, { demoDistanceM }));
}
