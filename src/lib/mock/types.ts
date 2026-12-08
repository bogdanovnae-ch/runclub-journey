import type {
  ChatType,
  Coords,
  FeedEventType,
  FriendshipStatus,
  LiveMatchStatus,
  Polyline,
  RoutingMode,
  RunStatus,
  RunVisibility,
  RunnerLevel,
  ShareLocation,
} from "@/types/api";

/** Демо-бегун: движется по замкнутому маршруту, позиция считается от текущего времени. */
export interface DemoMotion {
  path: Polyline;
  paceSecPerKm: number;
  /** Смещение по маршруту в метрах, чтобы боты не шли синхронно. */
  offsetM: number;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  city: string;
  avatarUrl: string | null;
  preferredPaceSecPerKm: number;
  preferredDistanceM: number;
  level: RunnerLevel;
  bio: string;
  shareLocation: ShareLocation;
  home: Coords;
  createdAt: string;
  demo?: DemoMotion;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
}

export interface FriendshipRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: FriendshipStatus;
  createdAt: string;
}

export interface RouteRecord {
  id: string;
  ownerId: string;
  title: string;
  start: Coords;
  waypoints: Coords[];
  end: Coords | null;
  distanceM: number;
  polyline: Polyline;
  provider: "yandex_routing" | "osrm_foot" | "geodesic_fallback";
  mode: RoutingMode;
  rawMeta: Record<string, unknown>;
  createdAt: string;
}

export interface RunRecord {
  id: string;
  creatorId: string;
  routeId: string | null;
  title: string;
  start: Coords;
  distanceM: number;
  plannedStartAt: string;
  paceSecPerKm: number;
  visibility: RunVisibility;
  clubId: string | null;
  status: RunStatus;
  polyline: Polyline | null;
  participantIds: string[];
  createdAt: string;
}

export interface RunResultRecord {
  id: string;
  runId: string | null;
  userId: string;
  /** Команда, зафиксированная в пробежке на старте. Не меняется при смене клуба. */
  clubId: string | null;
  distanceM: number;
  durationSec: number;
  avgPaceSecPerKm: number;
  withOthers: boolean;
  finishedAt: string;
}

export interface LiveSessionRecord {
  id: string;
  userId: string;
  radiusM: number;
  paceSecPerKm: number;
  lat: number | null;
  lon: number | null;
  headingDeg: number | null;
  speedMps: number | null;
  plannedPolyline: Polyline | null;
  startedAt: string;
  lastSeenAt: string;
  active: boolean;
  /** Метки времени heartbeat для rate-limit. */
  heartbeatLog: number[];
}

export interface LiveMatchRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  score: number;
  meetPoint: Coords | null;
  etaSec: number | null;
  status: LiveMatchStatus;
  createdAt: string;
}

export interface ClubRecord {
  id: string;
  name: string;
  city: string;
  description: string;
  ownerId: string;
  createdAt: string;
}

export interface ClubMemberRecord {
  clubId: string;
  userId: string;
  role: "owner" | "member";
  joinedAt: string;
}

export interface ClubGoalRecord {
  id: string;
  clubId: string;
  title: string;
  targetKm: number;
  periodStart: string;
  periodEnd: string;
  rewardNote: string | null;
  createdAt: string;
}

export interface ChatRecord {
  id: string;
  type: ChatType;
  title: string;
  refId: string | null;
  memberIds: string[];
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  createdAt: string;
}

export interface FeedEventRecord {
  id: string;
  type: FeedEventType;
  actorId: string | null;
  text: string;
  payload: Record<string, unknown>;
  audience: "public" | "friends" | "club";
  clubId: string | null;
  createdAt: string;
}

export interface AchievementRecord {
  id: string;
  code: string;
  title: string;
  description: string;
}

export interface UserAchievementRecord {
  userId: string;
  achievementId: string;
  earnedAt: string;
}

export interface Db {
  users: UserRecord[];
  sessions: SessionRecord[];
  friendships: FriendshipRecord[];
  routes: RouteRecord[];
  runs: RunRecord[];
  runResults: RunResultRecord[];
  liveSessions: LiveSessionRecord[];
  liveMatches: LiveMatchRecord[];
  clubs: ClubRecord[];
  clubMembers: ClubMemberRecord[];
  clubGoals: ClubGoalRecord[];
  chats: ChatRecord[];
  messages: MessageRecord[];
  feed: FeedEventRecord[];
  achievements: AchievementRecord[];
  userAchievements: UserAchievementRecord[];
}
