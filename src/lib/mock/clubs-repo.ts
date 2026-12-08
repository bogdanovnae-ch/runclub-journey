import type { Club, ClubGoal, ClubGoalProgress, PublicProfile } from "@/types/api";

import { mapPublicProfile, publicProfilesByIds, userById } from "./mappers";
import { newId } from "./seed";
import { addFeedEvent } from "./social-repo";
import { getDb } from "./store";
import type { ClubGoalRecord, ClubRecord } from "./types";

function membersCount(clubId: string): number {
  return getDb().clubMembers.filter((item) => item.clubId === clubId).length;
}

function mapClub(record: ClubRecord, viewerId: string): Club {
  return {
    id: record.id,
    name: record.name,
    city: record.city,
    description: record.description,
    owner_id: record.ownerId,
    members_count: membersCount(record.id),
    is_member: getDb().clubMembers.some(
      (item) => item.clubId === record.id && item.userId === viewerId,
    ),
    created_at: record.createdAt,
  };
}

export function listClubs(viewerId: string, search?: string): Club[] {
  const query = search?.trim().toLowerCase();
  return getDb()
    .clubs.filter((club) =>
      query
        ? club.name.toLowerCase().includes(query) ||
          club.city.toLowerCase().includes(query)
        : true,
    )
    .map((club) => mapClub(club, viewerId))
    .sort((a, b) => b.members_count - a.members_count);
}

export function getClub(clubId: string, viewerId: string): Club | null {
  const record = getDb().clubs.find((item) => item.id === clubId);
  return record ? mapClub(record, viewerId) : null;
}

export function createClub(
  ownerId: string,
  input: { name: string; city?: string; description?: string },
): Club {
  const db = getDb();
  const owner = userById(ownerId);

  const record: ClubRecord = {
    id: newId("club"),
    name: input.name.trim(),
    city: input.city?.trim() || owner?.city || "",
    description: input.description?.trim() ?? "",
    ownerId,
    createdAt: new Date().toISOString(),
  };
  db.clubs.push(record);
  db.clubMembers.push({
    clubId: record.id,
    userId: ownerId,
    role: "owner",
    joinedAt: new Date().toISOString(),
  });

  return mapClub(record, ownerId);
}

export function joinClub(
  clubId: string,
  userId: string,
): { club: Club } | { error: "NOT_FOUND" | "ALREADY_MEMBER" } {
  const db = getDb();
  const record = db.clubs.find((item) => item.id === clubId);
  if (!record) return { error: "NOT_FOUND" };

  const already = db.clubMembers.some(
    (item) => item.clubId === clubId && item.userId === userId,
  );
  if (already) return { error: "ALREADY_MEMBER" };

  db.clubMembers.push({
    clubId,
    userId,
    role: "member",
    joinedAt: new Date().toISOString(),
  });

  const user = userById(userId);
  addFeedEvent({
    type: "motivation",
    actorId: userId,
    text: `${user?.displayName ?? "Бегун"} вступил в клуб «${record.name}»`,
    audience: "club",
    clubId,
  });

  return { club: mapClub(record, userId) };
}

export function leaveClub(
  clubId: string,
  userId: string,
): { club: Club } | { error: "NOT_FOUND" } {
  const db = getDb();
  const record = db.clubs.find((item) => item.id === clubId);
  if (!record) return { error: "NOT_FOUND" };

  const index = db.clubMembers.findIndex(
    (item) => item.clubId === clubId && item.userId === userId,
  );
  if (index >= 0) db.clubMembers.splice(index, 1);

  return { club: mapClub(record, userId) };
}

export function listMembers(clubId: string): PublicProfile[] {
  const ids = getDb()
    .clubMembers.filter((item) => item.clubId === clubId)
    .map((item) => item.userId);
  return publicProfilesByIds(ids);
}

function mapGoal(record: ClubGoalRecord): ClubGoal {
  return {
    id: record.id,
    club_id: record.clubId,
    title: record.title,
    target_km: record.targetKm,
    period_start: record.periodStart,
    period_end: record.periodEnd,
    reward_note: record.rewardNote,
    created_at: record.createdAt,
  };
}

export function listGoals(clubId: string): ClubGoal[] {
  return getDb()
    .clubGoals.filter((goal) => goal.clubId === clubId)
    .map(mapGoal)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function createGoal(
  clubId: string,
  input: {
    title: string;
    target_km: number;
    period_start: string;
    period_end: string;
    reward_note?: string | null;
  },
): ClubGoal | null {
  const db = getDb();
  if (!db.clubs.some((club) => club.id === clubId)) return null;

  const record: ClubGoalRecord = {
    id: newId("goal"),
    clubId,
    title: input.title.trim(),
    targetKm: input.target_km,
    periodStart: input.period_start,
    periodEnd: input.period_end,
    rewardNote: input.reward_note?.trim() || null,
    createdAt: new Date().toISOString(),
  };
  db.clubGoals.push(record);
  return mapGoal(record);
}

/**
 * Прогресс клубной цели «Общий котёл»:
 * суммируются завершённые тренировки участников клуба за период цели.
 */
export function goalProgress(
  clubId: string,
  goalId: string,
): ClubGoalProgress | null {
  const db = getDb();
  const goal = db.clubGoals.find(
    (item) => item.id === goalId && item.clubId === clubId,
  );
  if (!goal) return null;

  const memberIds = new Set(
    db.clubMembers
      .filter((item) => item.clubId === clubId)
      .map((item) => item.userId),
  );

  const startMs = new Date(`${goal.periodStart}T00:00:00`).getTime();
  const endMs = new Date(`${goal.periodEnd}T23:59:59`).getTime();

  const perUser = new Map<string, number>();
  db.runResults.forEach((result) => {
    if (!memberIds.has(result.userId)) return;
    const ts = new Date(result.finishedAt).getTime();
    if (ts < startMs || ts > endMs) return;
    perUser.set(
      result.userId,
      (perUser.get(result.userId) ?? 0) + result.distanceM,
    );
  });

  const totalM = [...perUser.values()].reduce((sum, value) => sum + value, 0);
  const currentKm = Math.round(totalM / 100) / 10;

  const contributors = [...perUser.entries()]
    .map(([userId, distanceM]) => {
      const user = userById(userId);
      return user
        ? {
            user: mapPublicProfile(user),
            km: Math.round(distanceM / 100) / 10,
          }
        : null;
    })
    .filter((item): item is { user: PublicProfile; km: number } => item !== null)
    .sort((a, b) => b.km - a.km);

  const daysLeft = Math.max(
    0,
    Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000)),
  );

  return {
    goal: mapGoal(goal),
    current_km: currentKm,
    percent: Math.min(
      100,
      Math.round((currentKm / Math.max(1, goal.targetKm)) * 100),
    ),
    contributors,
    is_reached: currentKm >= goal.targetKm,
    days_left: daysLeft,
  };
}

/** Клуб участника, если членство ровно одно. Иначе активной команды нет. */
export function getActiveClub(userId: string): Club | null {
  const db = getDb();
  const memberships = db.clubMembers.filter((item) => item.userId === userId);
  if (memberships.length !== 1) return null;

  const record = db.clubs.find((club) => club.id === memberships[0].clubId);
  if (!record) return null;
  return mapClub(record, userId);
}

export function listMyClubs(userId: string): Club[] {
  const db = getDb();
  const clubIds = new Set(
    db.clubMembers
      .filter((item) => item.userId === userId)
      .map((item) => item.clubId),
  );
  return db.clubs
    .filter((club) => clubIds.has(club.id))
    .map((club) => mapClub(club, userId));
}
