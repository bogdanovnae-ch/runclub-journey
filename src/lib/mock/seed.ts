import { randomUUID } from "node:crypto";

import { densifyPath, polylineLengthM } from "@/lib/geo";
import { hashPassword } from "@/lib/password";
import type { Coords, Polyline } from "@/types/api";

import type {
  AchievementRecord,
  ChatRecord,
  ClubGoalRecord,
  ClubMemberRecord,
  ClubRecord,
  Db,
  FeedEventRecord,
  FriendshipRecord,
  MessageRecord,
  RouteRecord,
  RunRecord,
  RunResultRecord,
  UserRecord,
} from "./types";

/** Город запуска MVP. */
export const CITY = "Красноярск";
export const CITY_CENTER: Coords = { lat: 56.0153, lon: 92.8932 };

/** Пароль всех сидовых аккаунтов — для демонстрации. */
export const DEMO_PASSWORD = "runclub";

const minutes = (n: number) => n * 60 * 1000;
const hours = (n: number) => n * 60 * minutes(1);
const days = (n: number) => n * 24 * hours(1);

const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

const point = (lat: number, lon: number): Coords => ({ lat, lon });

/** Узнаваемые беговые локации города для маршрутов и пробежек. */
const PLACES = {
  tatyshev: point(56.0197, 92.8543),
  tatyshevNorth: point(56.0246, 92.8608),
  tatyshevEast: point(56.0221, 92.8791),
  embankment: point(56.0104, 92.8721),
  centralPark: point(56.0106, 92.8672),
  gorkyPark: point(56.0287, 92.9174),
  academGorodok: point(56.0034, 92.7469),
  stolby: point(55.9556, 92.7423),
  islandOtdyha: point(56.0087, 92.8339),
  severny: point(56.0672, 92.9231),
  vzletka: point(56.0397, 92.9053),
} as const;

interface SeedRunner {
  key: string;
  email: string;
  displayName: string;
  pace: number;
  distance: number;
  level: UserRecord["level"];
  bio: string;
  home: Coords;
  share: UserRecord["shareLocation"];
  demoPath?: Coords[];
  demoOffsetM?: number;
}

const RUNNERS: SeedRunner[] = [
  {
    key: "artem",
    email: "artem@runclub.ru",
    displayName: "Артём",
    pace: 300,
    distance: 10000,
    level: "advanced",
    bio: "Автор RUNCLUB. Бегаю на Татышеве почти каждый вечер.",
    home: PLACES.tatyshev,
    share: "live_only",
  },
  {
    key: "alexey",
    email: "alexey@runclub.ru",
    displayName: "Алексей",
    pace: 330,
    distance: 8000,
    level: "intermediate",
    bio: "Готовлюсь к полумарафону. Люблю компанию на длинных.",
    home: PLACES.embankment,
    share: "friends",
    demoPath: [
      PLACES.tatyshev,
      PLACES.tatyshevEast,
      PLACES.tatyshevNorth,
      PLACES.tatyshev,
    ],
    demoOffsetM: 0,
  },
  {
    key: "marina",
    email: "marina@runclub.ru",
    displayName: "Марина",
    pace: 360,
    distance: 5000,
    level: "intermediate",
    bio: "5 км в комфортном темпе, потом кофе.",
    home: PLACES.centralPark,
    share: "club",
    demoPath: [
      PLACES.centralPark,
      PLACES.embankment,
      PLACES.islandOtdyha,
      PLACES.centralPark,
    ],
    demoOffsetM: 700,
  },
  {
    key: "ekaterina",
    email: "ekaterina@runclub.ru",
    displayName: "Екатерина",
    pace: 390,
    distance: 4000,
    level: "beginner",
    bio: "Начала бегать месяц назад, ищу спокойную компанию.",
    home: PLACES.vzletka,
    share: "friends",
  },
  {
    key: "denis",
    email: "denis@runclub.ru",
    displayName: "Денис",
    pace: 285,
    distance: 12000,
    level: "advanced",
    bio: "Темповые вторники, длинные воскресенья.",
    home: PLACES.gorkyPark,
    share: "live_only",
    demoPath: [PLACES.gorkyPark, PLACES.vzletka, PLACES.severny, PLACES.gorkyPark],
    demoOffsetM: 1500,
  },
  {
    key: "olga",
    email: "olga@runclub.ru",
    displayName: "Ольга",
    pace: 345,
    distance: 7000,
    level: "intermediate",
    bio: "Бегаю по набережной до работы.",
    home: PLACES.embankment,
    share: "club",
    demoPath: [
      PLACES.embankment,
      PLACES.centralPark,
      PLACES.tatyshev,
      PLACES.embankment,
    ],
    demoOffsetM: 2300,
  },
  {
    key: "pavel",
    email: "pavel@runclub.ru",
    displayName: "Павел",
    pace: 315,
    distance: 9000,
    level: "advanced",
    bio: "Трейл на Столбах по выходным.",
    home: PLACES.stolby,
    share: "friends",
  },
  {
    key: "irina",
    email: "irina@runclub.ru",
    displayName: "Ирина",
    pace: 375,
    distance: 5000,
    level: "beginner",
    bio: "Хочу пробежать первую десятку осенью.",
    home: PLACES.academGorodok,
    share: "club",
  },
  {
    key: "sergey",
    email: "sergey@runclub.ru",
    displayName: "Сергей",
    pace: 330,
    distance: 8000,
    level: "intermediate",
    bio: "Северный, утренние пробежки в 6:30.",
    home: PLACES.severny,
    share: "live_only",
    demoPath: [PLACES.severny, PLACES.vzletka, PLACES.gorkyPark, PLACES.severny],
    demoOffsetM: 3100,
  },
  {
    key: "anna",
    email: "anna@runclub.ru",
    displayName: "Анна",
    pace: 355,
    distance: 6000,
    level: "intermediate",
    bio: "Ищу партнёров на вечерние 6 км.",
    home: PLACES.islandOtdyha,
    share: "friends",
  },
  {
    key: "maxim",
    email: "maxim@runclub.ru",
    displayName: "Максим",
    pace: 300,
    distance: 10000,
    level: "advanced",
    bio: "Пейсер клуба на 5:00.",
    home: PLACES.tatyshevNorth,
    share: "club",
  },
  {
    key: "julia",
    email: "julia@runclub.ru",
    displayName: "Юлия",
    pace: 400,
    distance: 3000,
    level: "beginner",
    bio: "Бег + прогулка, начинаю с 3 км.",
    home: PLACES.centralPark,
    share: "off",
  },
];

interface SeedRunTemplate {
  creatorKey: string;
  title: string;
  path: Coords[];
  paceSecPerKm: number;
  startsInMs: number;
  participantKeys: string[];
  clubKey?: string;
}

const RUN_TEMPLATES: SeedRunTemplate[] = [
  {
    creatorKey: "alexey",
    title: "Вечерний круг по Татышеву",
    path: [PLACES.tatyshev, PLACES.tatyshevEast, PLACES.tatyshevNorth, PLACES.tatyshev],
    paceSecPerKm: 330,
    startsInMs: hours(3),
    participantKeys: ["alexey", "marina", "maxim"],
    clubKey: "tatyshev",
  },
  {
    creatorKey: "marina",
    title: "Лёгкие 5 км по набережной",
    path: [PLACES.embankment, PLACES.centralPark, PLACES.islandOtdyha],
    paceSecPerKm: 360,
    startsInMs: hours(20),
    participantKeys: ["marina", "ekaterina"],
    clubKey: "tatyshev",
  },
  {
    creatorKey: "denis",
    title: "Темповая десятка через Взлётку",
    path: [PLACES.gorkyPark, PLACES.vzletka, PLACES.severny],
    paceSecPerKm: 285,
    startsInMs: days(1) + hours(2),
    participantKeys: ["denis", "maxim"],
  },
  {
    creatorKey: "olga",
    title: "Утро в Центральном парке",
    path: [PLACES.centralPark, PLACES.embankment, PLACES.centralPark],
    paceSecPerKm: 345,
    startsInMs: days(1) + hours(14),
    participantKeys: ["olga", "anna", "julia"],
    clubKey: "morning",
  },
  {
    creatorKey: "pavel",
    title: "Трейл на Столбы",
    path: [PLACES.stolby, PLACES.academGorodok],
    paceSecPerKm: 420,
    startsInMs: days(2) + hours(4),
    participantKeys: ["pavel", "denis"],
  },
  {
    creatorKey: "sergey",
    title: "Северный: 8 км в разговорном темпе",
    path: [PLACES.severny, PLACES.vzletka, PLACES.severny],
    paceSecPerKm: 335,
    startsInMs: hours(30),
    participantKeys: ["sergey", "irina"],
    clubKey: "morning",
  },
  {
    creatorKey: "maxim",
    title: "Клубный лонг: 15 км по левому берегу",
    path: [PLACES.tatyshevNorth, PLACES.tatyshev, PLACES.embankment, PLACES.centralPark],
    paceSecPerKm: 320,
    startsInMs: days(3),
    participantKeys: ["maxim", "artem", "alexey", "olga"],
    clubKey: "tatyshev",
  },
];

const ACHIEVEMENTS: Omit<AchievementRecord, "id">[] = [
  {
    code: "first_run",
    title: "Первая пробежка",
    description: "Завершите первую тренировку в RUNCLUB",
  },
  {
    code: "first_joint_run",
    title: "Не один",
    description: "Пробегите вместе с кем-то из клуба",
  },
  {
    code: "streak_3",
    title: "Серия 3 дня",
    description: "Три дня подряд с тренировкой",
  },
  {
    code: "distance_50",
    title: "50 км",
    description: "Суммарно 50 км в RUNCLUB",
  },
  {
    code: "live_join",
    title: "Живой караван",
    description: "Присоединитесь к пробежке в реальном времени",
  },
  {
    code: "club_goal",
    title: "Общий котёл",
    description: "Внесите вклад в клубную цель",
  },
];

function buildPolyline(path: Coords[]): Polyline {
  return densifyPath(path, 100);
}

export function buildSeedDb(): Db {
  const now = Date.now();
  const password = hashPassword(DEMO_PASSWORD);

  const users: UserRecord[] = RUNNERS.map((runner, index) => {
    const demoPolyline = runner.demoPath ? buildPolyline(runner.demoPath) : null;
    return {
      id: `user-${runner.key}`,
      email: runner.email,
      passwordHash: password,
      displayName: runner.displayName,
      city: CITY,
      avatarUrl: null,
      preferredPaceSecPerKm: runner.pace,
      preferredDistanceM: runner.distance,
      level: runner.level,
      bio: runner.bio,
      shareLocation: runner.share,
      home: runner.home,
      createdAt: iso(-days(120 - index * 5)),
      demo: demoPolyline
        ? {
            path: demoPolyline,
            paceSecPerKm: runner.pace,
            offsetM: runner.demoOffsetM ?? 0,
          }
        : undefined,
    };
  });

  const userIdByKey = new Map(RUNNERS.map((r) => [r.key, `user-${r.key}`]));
  const id = (key: string) => userIdByKey.get(key) as string;

  const clubs: ClubRecord[] = [
    {
      id: "club-tatyshev",
      name: "Татышев Раннерс",
      city: CITY,
      description:
        "Клуб вечерних пробежек по острову Татышев. Три встречи в неделю, темп от 5:00 до 6:30.",
      ownerId: id("maxim"),
      createdAt: iso(-days(200)),
    },
    {
      id: "club-morning",
      name: "Утренний клуб 6:30",
      city: CITY,
      description:
        "Бегаем до работы. Спокойный темп, обязательный кофе после тренировки.",
      ownerId: id("olga"),
      createdAt: iso(-days(90)),
    },
  ];

  const clubIdByKey = new Map([
    ["tatyshev", "club-tatyshev"],
    ["morning", "club-morning"],
  ]);

  const clubMembers: ClubMemberRecord[] = [
    ...["maxim", "alexey", "marina", "artem", "denis"].map((key, index) => ({
      clubId: "club-tatyshev",
      userId: id(key),
      role: (key === "maxim" ? "owner" : "member") as ClubMemberRecord["role"],
      joinedAt: iso(-days(150 - index * 10)),
    })),
    ...["olga", "anna", "julia", "sergey", "irina"].map((key, index) => ({
      clubId: "club-morning",
      userId: id(key),
      role: (key === "olga" ? "owner" : "member") as ClubMemberRecord["role"],
      joinedAt: iso(-days(80 - index * 7)),
    })),
  ];

  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const clubGoals: ClubGoalRecord[] = [
    {
      id: "goal-tatyshev-500",
      clubId: "club-tatyshev",
      title: "500 км клубом за неделю",
      targetKm: 500,
      periodStart: weekStart.toISOString().slice(0, 10),
      periodEnd: weekEnd.toISOString().slice(0, 10),
      rewardNote: "Скидка 50% на раф в кофейне-партнёре в воскресенье",
      createdAt: iso(-days(3)),
    },
    {
      id: "goal-morning-200",
      clubId: "club-morning",
      title: "200 км до конца недели",
      targetKm: 200,
      periodStart: weekStart.toISOString().slice(0, 10),
      periodEnd: weekEnd.toISOString().slice(0, 10),
      rewardNote: "Бесплатная диагностика бега у партнёра",
      createdAt: iso(-days(2)),
    },
  ];

  const routes: RouteRecord[] = [];
  const runs: RunRecord[] = [];

  RUN_TEMPLATES.forEach((template, index) => {
    const polyline = buildPolyline(template.path);
    const distanceM = polylineLengthM(polyline);
    const routeId = `route-${index + 1}`;
    const creatorId = id(template.creatorKey);

    routes.push({
      id: routeId,
      ownerId: creatorId,
      title: template.title,
      start: template.path[0],
      waypoints: template.path.slice(1, -1),
      end: template.path[template.path.length - 1],
      distanceM,
      polyline,
      provider: "geodesic_fallback",
      mode: "pedestrian",
      rawMeta: { seeded: true },
      createdAt: iso(-days(5) + index * hours(2)),
    });

    runs.push({
      id: `run-${index + 1}`,
      creatorId,
      routeId,
      title: template.title,
      start: template.path[0],
      distanceM,
      plannedStartAt: iso(template.startsInMs),
      paceSecPerKm: template.paceSecPerKm,
      visibility: template.clubKey ? "club" : "public",
      clubId: template.clubKey ? (clubIdByKey.get(template.clubKey) ?? null) : null,
      status: "scheduled",
      polyline,
      participantIds: template.participantKeys.map(id),
      createdAt: iso(-days(4) + index * hours(3)),
    });
  });

  // История тренировок: наполняет статистику, серии и прогресс клубных целей.
  const runResults: RunResultRecord[] = [];
  const historyPlan: { key: string; daysAgo: number; km: number; pace: number }[] = [
    { key: "artem", daysAgo: 1, km: 8, pace: 305 },
    { key: "artem", daysAgo: 2, km: 5, pace: 320 },
    { key: "artem", daysAgo: 3, km: 12, pace: 300 },
    { key: "artem", daysAgo: 5, km: 6, pace: 315 },
    { key: "artem", daysAgo: 8, km: 10, pace: 298 },
    { key: "alexey", daysAgo: 1, km: 10, pace: 332 },
    { key: "alexey", daysAgo: 3, km: 7, pace: 340 },
    { key: "alexey", daysAgo: 6, km: 21, pace: 345 },
    { key: "marina", daysAgo: 2, km: 5, pace: 358 },
    { key: "marina", daysAgo: 4, km: 6, pace: 362 },
    { key: "denis", daysAgo: 1, km: 15, pace: 288 },
    { key: "denis", daysAgo: 2, km: 12, pace: 284 },
    { key: "denis", daysAgo: 4, km: 18, pace: 292 },
    { key: "maxim", daysAgo: 1, km: 12, pace: 302 },
    { key: "maxim", daysAgo: 3, km: 14, pace: 305 },
    { key: "olga", daysAgo: 1, km: 7, pace: 344 },
    { key: "olga", daysAgo: 2, km: 8, pace: 350 },
    { key: "sergey", daysAgo: 2, km: 9, pace: 330 },
    { key: "anna", daysAgo: 3, km: 6, pace: 356 },
    { key: "julia", daysAgo: 2, km: 3, pace: 402 },
    { key: "irina", daysAgo: 4, km: 5, pace: 374 },
    { key: "ekaterina", daysAgo: 5, km: 4, pace: 392 },
    { key: "pavel", daysAgo: 6, km: 16, pace: 400 },
  ];

  const historyClubId = {
    maxim: "club-tatyshev",
    alexey: "club-tatyshev",
    marina: "club-tatyshev",
    artem: "club-tatyshev",
    denis: "club-tatyshev",
    olga: "club-morning",
    anna: "club-morning",
    julia: "club-morning",
    sergey: "club-morning",
    irina: "club-morning",
    ekaterina: null,
    pavel: null,
  } as const;

  historyPlan.forEach((entry, index) => {
    const userId = id(entry.key);
    const distanceM = entry.km * 1000;
    const clubId = historyClubId[entry.key as keyof typeof historyClubId];
    runResults.push({
      id: `result-${index + 1}`,
      runId: null,
      userId,
      clubId,
      distanceM,
      durationSec: Math.round((distanceM / 1000) * entry.pace),
      avgPaceSecPerKm: entry.pace,
      withOthers: index % 3 === 0,
      finishedAt: iso(-days(entry.daysAgo) + hours(19)),
    });
  });

  const friendships: FriendshipRecord[] = [
    { from: "artem", to: "alexey", status: "accepted" as const },
    { from: "artem", to: "marina", status: "accepted" as const },
    { from: "artem", to: "maxim", status: "accepted" as const },
    { from: "alexey", to: "olga", status: "accepted" as const },
    { from: "marina", to: "anna", status: "accepted" as const },
    { from: "denis", to: "artem", status: "pending" as const },
    { from: "sergey", to: "artem", status: "pending" as const },
    { from: "olga", to: "julia", status: "accepted" as const },
  ].map((item, index) => ({
    id: `friendship-${index + 1}`,
    fromUserId: id(item.from),
    toUserId: id(item.to),
    status: item.status,
    createdAt: iso(-days(30 - index)),
  }));

  const chats: ChatRecord[] = [
    {
      id: "chat-artem-alexey",
      type: "direct",
      title: "Алексей",
      refId: null,
      memberIds: [id("artem"), id("alexey")],
      createdAt: iso(-days(4)),
    },
    {
      id: "chat-artem-marina",
      type: "direct",
      title: "Марина",
      refId: null,
      memberIds: [id("artem"), id("marina")],
      createdAt: iso(-days(2)),
    },
    {
      id: "chat-run-1",
      type: "run",
      title: "Вечерний круг по Татышеву",
      refId: "run-1",
      memberIds: [id("alexey"), id("marina"), id("maxim"), id("artem")],
      createdAt: iso(-days(1)),
    },
    {
      id: "chat-club-tatyshev",
      type: "club",
      title: "Татышев Раннерс",
      refId: "club-tatyshev",
      memberIds: ["maxim", "alexey", "marina", "artem", "denis"].map(id),
      createdAt: iso(-days(60)),
    },
  ];

  const messagePlan: { chatId: string; key: string; text: string; minAgo: number }[] = [
    {
      chatId: "chat-artem-alexey",
      key: "alexey",
      text: "Привет! Бежишь сегодня вечером?",
      minAgo: 180,
    },
    {
      chatId: "chat-artem-alexey",
      key: "artem",
      text: "Да, планирую круг по Татышеву в 19:00.",
      minAgo: 172,
    },
    {
      chatId: "chat-artem-alexey",
      key: "alexey",
      text: "Отлично, темп 5:30 подойдёт?",
      minAgo: 168,
    },
    {
      chatId: "chat-artem-marina",
      key: "marina",
      text: "Спасибо за компанию вчера, было легко!",
      minAgo: 600,
    },
    {
      chatId: "chat-run-1",
      key: "maxim",
      text: "Встречаемся у главного входа на остров.",
      minAgo: 90,
    },
    {
      chatId: "chat-run-1",
      key: "marina",
      text: "Буду минут на пять позже, начинайте разминку.",
      minAgo: 45,
    },
    {
      chatId: "chat-club-tatyshev",
      key: "maxim",
      text: "До цели 500 км осталось чуть больше сотни. Подключаемся!",
      minAgo: 300,
    },
  ];

  const messages: MessageRecord[] = messagePlan.map((item, index) => ({
    id: `message-${index + 1}`,
    chatId: item.chatId,
    senderId: id(item.key),
    text: item.text,
    createdAt: iso(-minutes(item.minAgo)),
  }));

  const feedPlan: {
    type: FeedEventRecord["type"];
    key: string | null;
    text: string;
    minAgo: number;
    audience?: FeedEventRecord["audience"];
    clubId?: string | null;
  }[] = [
    {
      type: "run_finished",
      key: "denis",
      text: "Денис завершил тренировку: 15 км за 1:12:00, темп 4:48 /км",
      minAgo: 120,
    },
    {
      type: "run_created",
      key: "alexey",
      text: "Алексей создал пробежку «Вечерний круг по Татышеву» на сегодня",
      minAgo: 200,
    },
    {
      type: "club_goal_progress",
      key: "maxim",
      text: "Клуб «Татышев Раннерс» прошёл 78% недельной цели 500 км",
      minAgo: 240,
      audience: "club",
      clubId: "club-tatyshev",
    },
    {
      type: "achievement_earned",
      key: "julia",
      text: "Юлия получила достижение «Первая пробежка»",
      minAgo: 400,
    },
    {
      type: "run_joined",
      key: "marina",
      text: "Марина присоединилась к пробежке «Лёгкие 5 км по набережной»",
      minAgo: 520,
    },
    {
      type: "motivation",
      key: null,
      text: "Сегодня в городе 6 запланированных пробежек. Найдите компанию в один клик.",
      minAgo: 30,
    },
    {
      type: "run_finished",
      key: "olga",
      text: "Ольга завершила тренировку: 7 км за 40:08, темп 5:44 /км",
      minAgo: 720,
    },
  ];

  const feed: FeedEventRecord[] = feedPlan.map((item, index) => ({
    id: `feed-${index + 1}`,
    type: item.type,
    actorId: item.key ? id(item.key) : null,
    text: item.text,
    payload: {},
    audience: item.audience ?? "public",
    clubId: item.clubId ?? null,
    createdAt: iso(-minutes(item.minAgo)),
  }));

  const achievements: AchievementRecord[] = ACHIEVEMENTS.map((a, index) => ({
    id: `achievement-${index + 1}`,
    ...a,
  }));

  const achievementIdByCode = new Map(achievements.map((a) => [a.code, a.id]));

  const userAchievements = [
    { key: "artem", code: "first_run", daysAgo: 100 },
    { key: "artem", code: "distance_50", daysAgo: 40 },
    { key: "artem", code: "first_joint_run", daysAgo: 60 },
    { key: "alexey", code: "first_run", daysAgo: 90 },
    { key: "alexey", code: "club_goal", daysAgo: 10 },
    { key: "julia", code: "first_run", daysAgo: 1 },
    { key: "denis", code: "distance_50", daysAgo: 20 },
  ].map((item) => ({
    userId: id(item.key),
    achievementId: achievementIdByCode.get(item.code) as string,
    earnedAt: iso(-days(item.daysAgo)),
  }));

  return {
    users,
    sessions: [],
    friendships,
    routes,
    runs,
    runResults,
    liveSessions: [],
    liveMatches: [],
    clubs,
    clubMembers,
    clubGoals,
    chats,
    messages,
    feed,
    achievements,
    userAchievements,
  };
}

export function newId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}
