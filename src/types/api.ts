/**
 * Типы контракта API RUNCLUB. Соответствуют docs/API.md.
 * Именование полей — snake_case, как в спецификации.
 */

export type Coords = { lat: number; lon: number };

/** Полилиния маршрута в формате [[lat, lon], ...] */
export type Polyline = [number, number][];

export type ShareLocation = "off" | "friends" | "club" | "live_only";

export type RunnerLevel = "beginner" | "intermediate" | "advanced";

export interface PublicProfile {
  id: string;
  display_name: string;
  city: string;
  avatar_url: string | null;
  preferred_pace_sec_per_km: number;
  preferred_distance_m: number;
  level: RunnerLevel;
  bio?: string;
}

export interface MyProfile extends PublicProfile {
  email: string;
  privacy: { share_location: ShareLocation };
}

export interface NearbyUser extends PublicProfile {
  distance_m: number;
  lat?: number;
  lon?: number;
  is_live: boolean;
}

export type FriendshipStatus = "pending" | "accepted" | "declined";

export interface FriendRequest {
  id: string;
  from_user: PublicProfile;
  to_user: PublicProfile;
  status: FriendshipStatus;
  created_at: string;
}

export type RoutingMode = "pedestrian";

export type RouteProvider =
  | "yandex_routing"
  | "osrm_foot"
  | "geodesic_fallback";

export interface YandexRouteMeta {
  provider: RouteProvider;
  mode: RoutingMode;
  polyline: Polyline;
  raw_meta?: Record<string, unknown>;
}

export interface RouteDoc {
  id: string;
  owner_id: string;
  title: string;
  start: Coords;
  waypoints: Coords[];
  end: Coords | null;
  distance_m: number;
  yandex_route: YandexRouteMeta;
  created_at: string;
}

export type RunStatus = "scheduled" | "live" | "finished" | "cancelled";

export type RunVisibility = "public" | "friends" | "club";

export interface Run {
  id: string;
  creator: PublicProfile;
  route_id: string | null;
  title: string;
  start: Coords;
  distance_m: number;
  planned_start_at: string;
  pace_sec_per_km: number;
  visibility: RunVisibility;
  club_id: string | null;
  status: RunStatus;
  polyline: Polyline | null;
  participants: PublicProfile[];
  participants_count: number;
  joined: boolean;
  distance_from_me_m?: number;
  created_at: string;
}

export interface CreateRunBody {
  route_id?: string | null;
  title: string;
  start: Coords;
  distance_m: number;
  planned_start_at: string;
  pace_sec_per_km: number;
  visibility?: RunVisibility;
  club_id?: string | null;
  yandex_route?: {
    provider: YandexRouteMeta["provider"];
    polyline: Polyline;
    mode: RoutingMode;
  };
}

export interface FinishRunBody {
  distance_m: number;
  duration_sec: number;
  avg_pace_sec_per_km: number;
  polyline?: Polyline;
}

export interface MapsRouteRequest {
  from: Coords;
  to: Coords;
  waypoints?: Coords[];
  mode?: RoutingMode;
}

export interface MapsRouteResponse {
  distance_m: number;
  duration_sec: number;
  polyline: Polyline;
  provider: YandexRouteMeta["provider"];
  /** Причина переключения на геодезический фолбэк, если он применён. */
  note?: string | null;
}

export interface GeocodeResult {
  name: string;
  description: string;
  lat: number;
  lon: number;
  provider: "yandex_geocoder" | "unavailable";
}

export interface LiveSession {
  id: string;
  user_id: string;
  radius_m: number;
  pace_sec_per_km: number;
  lat: number | null;
  lon: number | null;
  heading_deg: number | null;
  speed_mps: number | null;
  planned_polyline: Polyline | null;
  started_at: string;
  last_seen_at: string;
  active: boolean;
}

export interface LiveStartBody {
  pace_sec_per_km?: number;
  radius_m?: number;
  planned_polyline?: Polyline | null;
}

export interface LiveHeartbeatBody {
  lat: number;
  lon: number;
  heading_deg?: number | null;
  pace_sec_per_km?: number;
  speed_mps?: number | null;
  planned_polyline?: Polyline | null;
  ts?: string;
}

export interface LiveNearbyItem {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  lat: number;
  lon: number;
  pace_sec_per_km: number;
  heading_deg: number | null;
  eta_meet_sec: number | null;
  meet_point: Coords | null;
  compatibility: number;
  is_demo: boolean;
  factors: {
    distance_m: number;
    pace_delta_sec: number;
    intersection_prob: number;
    freshness: number;
  };
}

export type LiveMatchStatus = "invited" | "accepted" | "declined" | "expired";

export interface LiveMatch {
  id: string;
  from_user: PublicProfile;
  to_user: PublicProfile;
  score: number;
  meet_point: Coords | null;
  eta_sec: number | null;
  status: LiveMatchStatus;
  created_at: string;
}

export interface LiveStateResponse {
  session: LiveSession | null;
  nearby: LiveNearbyItem[];
  incoming_matches: LiveMatch[];
  outgoing_matches: LiveMatch[];
}

export interface Club {
  id: string;
  name: string;
  city: string;
  description: string;
  owner_id: string;
  members_count: number;
  is_member: boolean;
  created_at: string;
}

export interface ClubGoal {
  id: string;
  club_id: string;
  title: string;
  target_km: number;
  period_start: string;
  period_end: string;
  reward_note: string | null;
  created_at: string;
}

export interface ClubGoalProgress {
  goal: ClubGoal;
  current_km: number;
  percent: number;
  contributors: { user: PublicProfile; km: number }[];
  is_reached: boolean;
  days_left: number;
}

export type FeedEventType =
  | "run_finished"
  | "run_created"
  | "run_joined"
  | "achievement_earned"
  | "club_goal_progress"
  | "motivation";

export interface FeedEvent {
  id: string;
  type: FeedEventType;
  actor: PublicProfile | null;
  text: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export type ChatType = "direct" | "run" | "club";

export interface Chat {
  id: string;
  type: ChatType;
  title: string;
  ref_id: string | null;
  members: PublicProfile[];
  last_message: Message | null;
  created_at: string;
}

export interface Message {
  id: string;
  chat_id: string;
  sender: PublicProfile;
  text: string;
  created_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  earned_at: string | null;
}

export interface StatsResponse {
  period: "week" | "month" | "all";
  total_distance_m: number;
  total_duration_sec: number;
  runs_count: number;
  avg_pace_sec_per_km: number | null;
  streak_days: number;
  joint_runs_count: number;
  club_contribution_km: number;
  chart: { label: string; distance_m: number }[];
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}
