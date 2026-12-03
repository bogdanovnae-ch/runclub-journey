import Link from "next/link";

import ClubCreateForm from "@/components/clubs/ClubCreateForm";
import ClubMembershipButton from "@/components/clubs/ClubMembershipButton";
import { goalProgress, listClubs, listGoals } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export default async function ClubsPage() {
  const user = await currentUser();
  if (!user) return null;

  const clubs = listClubs(user.id);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Клубы</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Локальные сообщества с общими целями вместо личных рекордов.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          {clubs.map((club) => {
            const goals = listGoals(club.id);
            const progress = goals
              .map((goal) => goalProgress(club.id, goal.id))
              .find((item) => item !== null);

            return (
              <article key={club.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/clubs/${club.id}`}
                      className="text-lg font-semibold text-neutral-50 hover:text-lime-300"
                    >
                      {club.name}
                    </Link>
                    <p className="mt-1 text-sm text-neutral-400">
                      {club.city} · участников: {club.members_count}
                    </p>
                  </div>
                  <ClubMembershipButton
                    clubId={club.id}
                    isMember={club.is_member}
                  />
                </div>

                <p className="mt-3 text-sm text-neutral-300">
                  {club.description}
                </p>

                {progress && (
                  <div className="mt-4">
                    <p className="text-xs text-neutral-400">
                      {progress.goal.title}
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-lime-400"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-neutral-400">
                      {progress.current_km} из {progress.goal.target_km} км
                      {progress.goal.reward_note
                        ? ` · награда: ${progress.goal.reward_note}`
                        : ""}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <aside>
          <div className="card">
            <p className="stat-label">Создать клуб</p>
            <ClubCreateForm defaultCity={user.city} />
          </div>
        </aside>
      </div>
    </div>
  );
}
