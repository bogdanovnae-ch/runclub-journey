import Link from "next/link";
import { notFound } from "next/navigation";

import ClubGoalForm from "@/components/clubs/ClubGoalForm";
import ClubMembershipButton from "@/components/clubs/ClubMembershipButton";
import RunCard from "@/components/runs/RunCard";
import { formatPace } from "@/lib/format";
import {
  getClub,
  goalProgress,
  listGoals,
  listMembers,
} from "@/lib/mock/clubs-repo";
import { listRuns } from "@/lib/mock/runs-repo";
import { currentUser } from "@/lib/session";
import type { ClubGoalProgress } from "@/types/api";

export default async function ClubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await currentUser();
  if (!user) return null;

  const { id } = await params;
  const club = getClub(id, user.id);
  if (!club) notFound();

  const members = listMembers(id);
  const progressList = listGoals(id)
    .map((goal) => goalProgress(id, goal.id))
    .filter((item): item is ClubGoalProgress => item !== null);
  const runs = listRuns({ viewerId: user.id, clubId: id });

  return (
    <div className="space-y-6">
      <Link href="/clubs" className="text-sm text-lime-400 hover:underline">
        ← Все клубы
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{club.name}</h1>
          <p className="mt-1 text-sm text-neutral-400">
            {club.city} · участников: {club.members_count}
          </p>
          <p className="mt-3 max-w-2xl text-sm text-neutral-300">
            {club.description}
          </p>
        </div>
        <ClubMembershipButton clubId={club.id} isMember={club.is_member} />
      </header>

      <section className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Общий котёл</h2>

          {progressList.length === 0 && (
            <p className="card text-sm text-neutral-400">
              Целей пока нет. Создайте первую — например, 500 км за неделю.
            </p>
          )}

          {progressList.map((progress) => (
            <article key={progress.goal.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-neutral-50">
                    {progress.goal.title}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-400">
                    {progress.goal.period_start} — {progress.goal.period_end} ·
                    осталось {progress.days_left} дн
                  </p>
                </div>
                <span className={progress.is_reached ? "badge-live" : "badge"}>
                  {progress.percent}%
                </span>
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-lime-400"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-neutral-300">
                {progress.current_km} из {progress.goal.target_km} км
              </p>

              {progress.goal.reward_note && (
                <p className="mt-2 text-xs text-lime-300">
                  Награда: {progress.goal.reward_note}
                </p>
              )}

              {progress.contributors.length > 0 && (
                <div className="mt-4">
                  <p className="stat-label">Вклад участников</p>
                  <ul className="mt-2 space-y-1 text-sm text-neutral-300">
                    {progress.contributors.slice(0, 5).map((item) => (
                      <li key={item.user.id} className="flex justify-between">
                        <span>{item.user.display_name}</span>
                        <span className="text-neutral-400">{item.km} км</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}

          <h2 className="pt-2 text-lg font-semibold">Клубные пробежки</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {runs.length === 0 && (
              <p className="card text-sm text-neutral-400">
                Пробежек нет. Создайте маршрут и пригласите клуб.
              </p>
            )}
            {runs.map((run) => (
              <RunCard key={run.id} run={run} joinable />
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card">
            <p className="stat-label">Новая цель клуба</p>
            <ClubGoalForm clubId={club.id} />
          </div>

          <div className="card">
            <p className="stat-label">Участники</p>
            <ul className="mt-3 space-y-2 text-sm">
              {members.map((member) => (
                <li key={member.id} className="flex justify-between">
                  <span className="text-neutral-200">
                    {member.display_name}
                  </span>
                  <span className="text-xs text-neutral-500">
                    {formatPace(member.preferred_pace_sec_per_km)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </div>
  );
}
