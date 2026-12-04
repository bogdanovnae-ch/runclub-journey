import { formatKm, pluralRu } from "@/lib/journey/format";
import type {
  JourneyProgress,
  JourneyRouteInfo,
  JourneyTeam,
} from "@/types/journey";

export default function JourneySummary({
  team,
  route,
  progress,
  myContributionM,
}: {
  team: JourneyTeam;
  route: JourneyRouteInfo;
  progress: JourneyProgress;
  myContributionM: number;
}) {
  const membersLabel = pluralRu(team.members_count, [
    "участник",
    "участника",
    "участников",
  ]);

  return (
    <article className="card min-w-0">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words text-neutral-50">
            {team.name}
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            {team.members_count} {membersLabel}
          </p>
        </div>
        <span className={progress.is_completed ? "badge-live" : "badge"}>
          {progress.percent}%
        </span>
      </div>

      <p className="mt-4 text-sm break-words text-neutral-300">
        Маршрут · {route.title}
      </p>
      <p className="stat-value mt-2 break-words">
        {formatKm(progress.distance_m)} из {formatKm(progress.length_m)}
      </p>

      <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-lime-400"
          style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
        />
      </div>

      {progress.is_completed ? (
        <p className="mt-4 text-sm break-words text-lime-300">
          Маршрут пройден! Команда открыла {progress.opened_count} из{" "}
          {progress.total_count} точек.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-neutral-300">
            Осталось {formatKm(progress.remaining_m)}
          </p>
          {progress.next_checkpoint && (
            <p className="mt-4 rounded-xl border border-lime-400/40 bg-lime-400/10 px-3 py-3 text-sm break-words text-neutral-50">
              Дальше: {progress.next_checkpoint.title} · через{" "}
              {formatKm(progress.next_checkpoint.remaining_m)}
            </p>
          )}
        </>
      )}

      <p className="mt-4 text-sm text-neutral-300">
        Открыто точек: {progress.opened_count} из {progress.total_count}
      </p>

      <div className="mt-4 border-t border-white/10 pt-4">
        <p className="stat-label">Ваш вклад</p>
        <p className="mt-1 text-lg font-semibold text-neutral-50">
          {formatKm(myContributionM)}
        </p>
      </div>
    </article>
  );
}
