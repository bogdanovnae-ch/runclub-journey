import FinishRunForm from "@/components/profile/FinishRunForm";
import FriendsPanel from "@/components/profile/FriendsPanel";
import ProfileForm from "@/components/profile/ProfileForm";
import StatsPanel from "@/components/profile/StatsPanel";
import { formatDateTime, formatDistance, formatDuration, formatPace } from "@/lib/format";
import { listMyClubs } from "@/lib/mock/clubs-repo";
import {
  listFriends,
  listIncomingRequests,
  listOutgoingRequests,
} from "@/lib/mock/friends-repo";
import { mapMyProfile } from "@/lib/mock/mappers";
import { getStats, listAchievements, resultsForUser } from "@/lib/mock/stats-repo";
import { currentUser } from "@/lib/session";

export default async function ProfilePage() {
  const user = await currentUser();
  if (!user) return null;

  const profile = mapMyProfile(user);
  const stats = getStats(user.id, "week");
  const achievements = listAchievements(user.id);
  const history = resultsForUser(user.id).slice(0, 8);
  const clubs = listMyClubs(user.id);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{profile.display_name}</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {profile.city} · обычный темп {formatPace(profile.preferred_pace_sec_per_km)} ·
          дистанция {formatDistance(profile.preferred_distance_m)}
        </p>
        {clubs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {clubs.map((club) => (
              <span key={club.id} className="badge">
                {club.name}
              </span>
            ))}
          </div>
        )}
      </header>

      <StatsPanel initialStats={stats} />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <p className="stat-label">Достижения</p>
          <ul className="mt-3 space-y-2">
            {achievements.map((achievement) => (
              <li
                key={achievement.id}
                className={
                  achievement.earned_at
                    ? "flex items-start gap-3 text-sm text-neutral-100"
                    : "flex items-start gap-3 text-sm text-neutral-500"
                }
              >
                <span
                  className={
                    achievement.earned_at
                      ? "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-lime-400/20 text-xs text-lime-300"
                      : "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white/5 text-xs"
                  }
                >
                  ★
                </span>
                <span>
                  <b>{achievement.title}</b> — {achievement.description}
                  {achievement.earned_at && (
                    <span className="block text-xs text-neutral-500">
                      получено {formatDateTime(achievement.earned_at)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <p className="stat-label">История тренировок</p>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-400">
              Пока нет записанных тренировок.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap justify-between gap-2 border-b border-white/5 pb-2 last:border-0"
                >
                  <span className="text-neutral-200">
                    {formatDistance(item.distanceM)} ·{" "}
                    {formatDuration(item.durationSec)}
                  </span>
                  <span className="text-xs text-neutral-500">
                    {formatPace(item.avgPaceSecPerKm)} ·{" "}
                    {formatDateTime(item.finishedAt)}
                    {item.withOthers ? " · вместе" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <FinishRunForm />
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <FriendsPanel
          friends={listFriends(user.id)}
          incoming={listIncomingRequests(user.id)}
          outgoing={listOutgoingRequests(user.id)}
        />
        <section className="card">
          <p className="stat-label">Профиль и приватность</p>
          <ProfileForm profile={profile} />
        </section>
      </div>
    </div>
  );
}
