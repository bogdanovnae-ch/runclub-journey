import type { MyProfile, PublicProfile } from "@/types/api";

import { getDb } from "./store";
import type { UserRecord } from "./types";

export function userById(id: string): UserRecord | undefined {
  return getDb().users.find((user) => user.id === id);
}

export function mapPublicProfile(user: UserRecord): PublicProfile {
  return {
    id: user.id,
    display_name: user.displayName,
    city: user.city,
    avatar_url: user.avatarUrl,
    preferred_pace_sec_per_km: user.preferredPaceSecPerKm,
    preferred_distance_m: user.preferredDistanceM,
    level: user.level,
    bio: user.bio,
  };
}

export function mapMyProfile(user: UserRecord): MyProfile {
  return {
    ...mapPublicProfile(user),
    email: user.email,
    privacy: { share_location: user.shareLocation },
  };
}

export function publicProfileById(id: string): PublicProfile | null {
  const user = userById(id);
  return user ? mapPublicProfile(user) : null;
}

export function publicProfilesByIds(ids: string[]): PublicProfile[] {
  return ids
    .map((id) => publicProfileById(id))
    .filter((profile): profile is PublicProfile => profile !== null);
}
