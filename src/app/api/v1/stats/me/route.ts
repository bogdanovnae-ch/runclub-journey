import { ok, stringParam, unauthorized } from "@/lib/http";
import { getStats, type StatsPeriod } from "@/lib/mock/stats-repo";
import { currentUser } from "@/lib/session";

const PERIODS: StatsPeriod[] = ["week", "month", "all"];

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const raw = stringParam(new URL(request.url).searchParams, "period");
  const period = PERIODS.includes(raw as StatsPeriod)
    ? (raw as StatsPeriod)
    : "week";

  return ok(getStats(user.id, period));
}
