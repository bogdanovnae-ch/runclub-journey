/**
 * Типы модуля «Путешествие команды».
 *
 * Контракт согласован заранее. Менять имена и типы полей без согласования
 * с руководителем задачи нельзя: на него опирается остальной код проекта.
 * Новые поля добавлять можно, если без них не обойтись, и тогда их нужно
 * описать в CHANGES.md.
 *
 * Все поля API — в snake_case, как во всём проекте (см. src/types/api.ts).
 * Расстояния везде в метрах, целыми числами.
 */

/**
 * Контрольная точка в исходных данных маршрута.
 * Хранится только на сервере. Клиенту отдаётся JourneyCheckpointView,
 * где содержимое закрытых точек скрыто.
 */
export interface JourneyCheckpointData {
  id: string;
  /** Порядковый номер точки в маршруте, с 1. */
  order: number;
  chapter_id: string;
  chapter_title: string;
  title: string;
  /** Тема карточки, например «История театрального искусства». */
  theme: string;
  /** Расстояние от старта серии, в метрах. Уникально в пределах маршрута. */
  threshold_m: number;
  lat: number | null;
  lon: number | null;
  photo_url: string | null;
  fact: string | null;
  source_url: string | null;
}

/** Виртуальный маршрут («серия»), составленный из нескольких глав. */
export interface JourneyRouteData {
  id: string;
  title: string;
  city: string;
  /** Длина маршрута L, в метрах. Последняя точка стоит ровно на L. */
  length_m: number;
  /** false: расстояния условные, их ещё не измерили по пешеходным дорожкам. */
  measured: boolean;
  note?: string;
  checkpoints: JourneyCheckpointData[];
}

/**
 * opened: порог точки пройден, карточка доступна.
 * next:   ближайшая закрытая точка (одна на маршрут, при завершённом маршруте её нет).
 * locked: остальные закрытые точки.
 */
export type CheckpointStatus = "opened" | "next" | "locked";

/**
 * Точка в том виде, в котором её видит участник.
 * У закрытых точек (next, locked) theme, photo_url, fact и source_url
 * всегда null: содержимое не должно попадать ни в ответ API, ни в HTML.
 * Координаты (lat, lon) наружу не отдаются.
 */
export interface JourneyCheckpointView {
  id: string;
  order: number;
  chapter_id: string;
  chapter_title: string;
  title: string;
  threshold_m: number;
  status: CheckpointStatus;
  /** Сколько метров команде осталось до открытия. У открытых точек 0. */
  remaining_m: number;
  theme: string | null;
  photo_url: string | null;
  fact: string | null;
  source_url: string | null;
}

export interface JourneyNextCheckpoint {
  id: string;
  title: string;
  remaining_m: number;
}

/** Результат расчёта прогресса по одному маршруту (чистая функция computeProgress). */
export interface JourneyProgress {
  /** Пройдено командой, D, в метрах (целое, не меньше 0). */
  distance_m: number;
  /** Длина маршрута L, в метрах. */
  length_m: number;
  /** Целое от 0 до 100, округление вниз. 100 только при distance_m >= length_m. */
  percent: number;
  /** Сколько осталось до конца маршрута. Не меньше 0. */
  remaining_m: number;
  /** distance_m >= length_m. */
  is_completed: boolean;
  opened_count: number;
  total_count: number;
  next_checkpoint: JourneyNextCheckpoint | null;
  /** Все точки, отсортированные по threshold_m по возрастанию. */
  checkpoints: JourneyCheckpointView[];
}

export interface JourneyTeam {
  id: string;
  name: string;
  members_count: number;
}

export interface JourneyRouteInfo {
  id: string;
  title: string;
  city: string;
  length_m: number;
}

/** Ответ GET /api/v1/journey. Тип ответа определяет поле state. */
export type JourneyStateResponse =
  | { state: "no_team" }
  | { state: "no_route"; team: JourneyTeam }
  | {
      state: "active";
      team: JourneyTeam;
      route: JourneyRouteInfo;
      progress: JourneyProgress;
      /** Личный вклад текущего пользователя в команду, в метрах. */
      my_contribution_m: number;
      /** true, если расстояние подменено параметром demo_km (только в разработке). */
      is_demo: boolean;
    };

export interface JourneyCheckpointLink {
  id: string;
  title: string;
  status: CheckpointStatus;
}

/** Ответ GET /api/v1/journey/checkpoints/[id]. */
export interface JourneyCheckpointCardResponse {
  checkpoint: JourneyCheckpointView;
  route: JourneyRouteInfo;
  /** Пройдено командой, в метрах. */
  distance_m: number;
  prev: JourneyCheckpointLink | null;
  next: JourneyCheckpointLink | null;
  is_demo: boolean;
}
