import Link from "next/link";

import RunCard from "@/components/runs/RunCard";
import { formatDistance, formatRelative } from "@/lib/format";
import { listMyClubs, goalProgress, listGoals } from "@/lib/mock/clubs-repo";
import { listRuns } from "@/lib/mock/runs-repo";
import { listFeed } from "@/lib/mock/social-repo";
import { getStats } from "@/lib/mock/stats-repo";
import { currentUser } from "@/lib/session";
import type { ClubGoalProgress } from "@/types/api";

const TYPE_GLYPH: Record<string, string> = {
  run_finished: "✓",
  run_created: "+",
  run_joined: "→",
  achievement_earned: "★",
  club_goal_progress: "%",
  motivation: "!",
};

export default async function FeedPage() {
  const user = await currentUser();
  if (!user) return null;

  const events = listFeed(user.id, 30);
  const stats = getStats(user.id, "week");
  const upcoming = listRuns({ viewerId: user.id, onlyMine: true }).filter(
    (run) => run.status === "scheduled",
  );

  const goals = listMyClubs(user.id)
    .flatMap((club) =>
      listGoals(club.id).map((goal) => goalProgress(club.id, goal.id)),
    )
    .filter((item): item is ClubGoalProgress => item !== null)
    .slice(0, 2);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section>
        <h1 className="text-2xl font-bold">Лента активности</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Что происходит у друзей и в ваших клубах.
        </p>

        <div className="mt-5 space-y-3">
          {events.length === 0 && (
            <p className="card text-sm text-neutral-400">
              Пока тихо. Создайте пробежку или найдите компанию рядом.
            </p>
          )}

          {events.map((event) => (
            <article key={event.id} className="card-tight flex gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-lime-400/15 text-sm font-bold text-lime-300">
                {TYPE_GLYPH[event.type] ?? "•"}
              </span>
              <div>
                <p className="text-sm text-neutral-100">{event.text}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  {formatRelative(event.created_at)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="space-y-4">
        <div className="card">
          <p className="stat-label">Моя неделя</p>
          <p className="stat-value mt-1">
            {formatDistance(stats.total_distance_m)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-neutral-400">
            <span>
              Тренировок: <b className="text-neutral-100">{stats.runs_count}</b>
            </span>
            <span>
              Серия: <b className="text-neutral-100">{stats.streak_days} дн</b>
            </span>
            <span>
              Вместе:{" "}
              <b className="text-neutral-100">{stats.joint_runs_count}</b>
            </span>
            <Link href="/profile" className="text-lime-400 hover:underline">
              Профиль →
            </Link>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <p className="stat-label">Мои пробежки</p>
            <Link href="/search" className="text-xs text-lime-400 hover:underline">
              Найти ещё
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {upcoming.length === 0 && (
              <p className="text-sm text-neutral-400">
                Нет запланированных пробежек.
              </p>
            )}
            {upcoming.slice(0, 3).map((run) => (
              <RunCard key={run.id} run={run} compact />
            ))}
          </div>
        </div>

        {goals.length > 0 && (
          <div className="card">
            <p className="stat-label">Общий котёл</p>
            <div className="mt-3 space-y-4">
              {goals.map((progress) => (
                <div key={progress.goal.id}>
                  <p className="text-sm font-medium text-neutral-100">
                    {progress.goal.title}
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-lime-400"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-neutral-400">
                    {progress.current_km} из {progress.goal.target_km} км ·{" "}
                    {progress.days_left} дн осталось
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
