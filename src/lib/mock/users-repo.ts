import { coarsen, haversineM } from "@/lib/geo";
import type { Coords, MyProfile, NearbyUser, ShareLocation } from "@/types/api";

import { areFriends } from "./friends-repo";
import { getActiveSession, runnerLiveState } from "./live-repo";
import { mapMyProfile, userById } from "./mappers";
import { getDb } from "./store";
import type { UserRecord } from "./types";

function shareCommonClub(a: string, b: string): boolean {
  const members = getDb().clubMembers;
  const aClubs = new Set(
    members.filter((item) => item.userId === a).map((item) => item.clubId),
  );
  return members.some(
    (item) => item.userId === b && aClubs.has(item.clubId),
  );
}

/**
 * Правило приватности геолокации из docs/API.md:
 * точные координаты видны только при явном согласии пользователя.
 */
export function canSeePreciseLocation(
  viewerId: string,
  user: UserRecord,
): boolean {
  if (viewerId === user.id) return true;

  switch (user.shareLocation) {
    case "off":
      return false;
    case "friends":
      return areFriends(viewerId, user.id);
    case "club":
      return shareCommonClub(viewerId, user.id);
    case "live_only":
      return getActiveSession(user.id) !== null || Boolean(user.demo);
    default:
      return false;
  }
}

function positionOf(user: UserRecord): { coords: Coords; isLive: boolean } {
  const live = runnerLiveState(user);
  if (live) return { coords: live.position, isLive: true };
  return { coords: user.home, isLive: false };
}

export interface NearbyQuery {
  viewerId: string;
  lat: number;
  lon: number;
  radiusM: number;
  paceMin?: number;
  paceMax?: number;
}

export function listNearbyUsers(query: NearbyQuery): NearbyUser[] {
  const db = getDb();
  const origin: Coords = { lat: query.lat, lon: query.lon };

  return db.users
    .filter((user) => user.id !== query.viewerId)
    // Пользователи с выключенным шарингом не попадают в геопоиск.
    .filter((user) => user.shareLocation !== ("off" satisfies ShareLocation))
    .filter((user) => {
      if (query.paceMin && user.preferredPaceSecPerKm < query.paceMin) {
        return false;
      }
      if (query.paceMax && user.preferredPaceSecPerKm > query.paceMax) {
        return false;
      }
      return true;
    })
    .map((user) => {
      const { coords, isLive } = positionOf(user);
      const precise = canSeePreciseLocation(query.viewerId, user);
      const distance = haversineM(origin, coords);
      const shown = precise ? coords : coarsen(coords);

      return {
        id: user.id,
        display_name: user.displayName,
        city: user.city,
        avatar_url: user.avatarUrl,
        preferred_pace_sec_per_km: user.preferredPaceSecPerKm,
        preferred_distance_m: user.preferredDistanceM,
        level: user.level,
        bio: user.bio,
        distance_m: precise
          ? Math.round(distance)
          : Math.round(distance / 100) * 100,
        lat: precise || isLive ? shown.lat : undefined,
        lon: precise || isLive ? shown.lon : undefined,
        is_live: isLive,
      } satisfies NearbyUser;
    })
    .filter((user) => user.distance_m <= query.radiusM)
    .sort((a, b) => a.distance_m - b.distance_m);
}

export interface ProfilePatch {
  display_name?: string;
  city?: string;
  bio?: string;
  preferred_pace_sec_per_km?: number;
  preferred_distance_m?: number;
  level?: UserRecord["level"];
  privacy?: { share_location?: ShareLocation };
  home?: Coords;
}

export function updateProfile(
  userId: string,
  patch: ProfilePatch,
): MyProfile | null {
  const user = userById(userId);
  if (!user) return null;

  if (patch.display_name?.trim()) user.displayName = patch.display_name.trim();
  if (patch.city?.trim()) user.city = patch.city.trim();
  if (patch.bio !== undefined) user.bio = patch.bio;
  if (patch.preferred_pace_sec_per_km) {
    user.preferredPaceSecPerKm = Math.round(patch.preferred_pace_sec_per_km);
  }
  if (patch.preferred_distance_m) {
    user.preferredDistanceM = Math.round(patch.preferred_distance_m);
  }
  if (patch.level) user.level = patch.level;
  if (patch.privacy?.share_location) {
    user.shareLocation = patch.privacy.share_location;
  }
  if (patch.home) user.home = patch.home;

  return mapMyProfile(user);
}
