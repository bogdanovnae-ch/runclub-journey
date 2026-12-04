/**
 * Чистая логика модуля «Путешествие команды»: проверка маршрута, расчёт
 * прогресса, безопасные ссылки. Здесь нет доступа к базе, к cookies и к сети,
 * только входные данные и результат. Поэтому всё проверяется автотестами:
 *
 *   npm test
 *
 * Новые импорты в этом файле допустимы только с `import type` и только из
 * "@/types/journey": файл запускается напрямую в Node без сборки.
 */
import type {
  CheckpointStatus,
  JourneyCheckpointView,
  JourneyProgress,
  JourneyRouteData,
} from "@/types/journey";

/**
 * Проверяет исходные данные маршрута. Возвращает список ошибок на русском
 * языке; пустой массив значит, что маршрут корректен.
 *
 * Ошибка, если:
 *  - длина маршрута (length_m) не целое число или не больше 0;
 *  - в маршруте нет ни одной точки;
 *  - у точки пустое название (после trim);
 *  - id точки повторяется;
 *  - порог точки (threshold_m) не целое число;
 *  - порог меньше 0 или больше длины маршрута;
 *  - порог совпадает с порогом другой точки;
 *  - самая дальняя точка стоит не ровно на длине маршрута.
 *
 * В тексте ошибки про конкретную точку указывайте её id.
 */
export function validateRoute(route: JourneyRouteData): string[] {
  const errors: string[] = [];

  if (!Number.isInteger(route.length_m) || route.length_m <= 0) {
    errors.push("Длина маршрута должна быть целым числом больше 0");
  }

  if (route.checkpoints.length === 0) {
    errors.push("В маршруте нет ни одной точки");
    return errors;
  }

  const seenIds = new Set<string>();
  const seenThresholds = new Set<number>();
  let farthest = route.checkpoints[0];

  for (const point of route.checkpoints) {
    if (point.title.trim() === "") {
      errors.push(`У точки ${point.id} пустое название`);
    }

    if (seenIds.has(point.id)) {
      errors.push(`Id точки ${point.id} повторяется`);
    }
    seenIds.add(point.id);

    if (!Number.isInteger(point.threshold_m)) {
      errors.push(`Порог точки ${point.id} должен быть целым числом`);
    }
    if (point.threshold_m < 0 || point.threshold_m > route.length_m) {
      errors.push(`Порог точки ${point.id} выходит за пределы маршрута`);
    }

    if (seenThresholds.has(point.threshold_m)) {
      errors.push(`Порог точки ${point.id} совпадает с порогом другой точки`);
    }
    seenThresholds.add(point.threshold_m);

    if (point.threshold_m > farthest.threshold_m) farthest = point;
  }

  if (farthest.threshold_m !== route.length_m) {
    errors.push(
      `Самая дальняя точка ${farthest.id} стоит не на длине маршрута`,
    );
  }

  return errors;
}

/**
 * Возвращает ссылку, только если это http или https. Иначе null.
 *
 *  - null, undefined, пустая строка и строка из пробелов дают null;
 *  - значение, которое не разбирается как абсолютный URL, даёт null
 *    (например "not a url", "//evil.com", "/page");
 *  - схемы javascript:, data:, ftp: и любые другие дают null;
 *  - если ссылка подходит, вернуть её без пробелов по краям, без других
 *    изменений (не нормализовать, не добавлять завершающий "/").
 */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  } catch {
    return null;
  }

  return trimmed;
}

/**
 * Возвращает адрес изображения, только если он безопасен. Иначе null.
 * Допустимо:
 *  - путь внутри сайта, начинающийся с одного "/" (например "/journey/a.jpg");
 *  - ссылка http или https (как в safeExternalUrl).
 * Не допускается: "//host/path" (адрес без схемы), javascript:, data: и всё прочее.
 * Пустое значение и null дают null. Пробелы по краям обрезаются.
 */
export function safeImageUrl(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return safeExternalUrl(trimmed);
}

/**
 * Разбирает параметр ?demo_km=… (только для разработки) и возвращает метры.
 *
 *  - "12.5" и "12,5" дают 12500;
 *  - "0" даёт 0;
 *  - результат округляется до целых метров: "0.0004" даёт 0, "1.2345" даёт 1235 (Math.round);
 *  - null, undefined, пустая строка, "abc", "-3", "1e3", "12 км" дают null;
 *  - значения больше 1000 км дают null.
 */
const DEMO_KM_MAX = 1000;
const DEMO_KM_PATTERN = /^\d+(?:[.,]\d+)?$/;

export function parseDemoKm(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!DEMO_KM_PATTERN.test(trimmed)) return null;

  const km = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(km) || km > DEMO_KM_MAX) return null;
  return Math.round(km * 1000);
}

/**
 * Считает прогресс команды по маршруту. D — пройденное расстояние в метрах,
 * L — длина маршрута (route.length_m).
 *
 * Вход:
 *  - D берётся как Math.floor(distanceM); если число отрицательное, NaN или
 *    бесконечное, считать D = 0;
 *  - исходный объект route менять нельзя (функция не должна его мутировать).
 *
 * Выход (см. тип JourneyProgress):
 *  - distance_m = D, length_m = L;
 *  - percent = min(100, floor(D * 100 / L)). 100 бывает только при D >= L;
 *  - remaining_m = max(0, L - D);
 *  - is_completed = D >= L;
 *  - checkpoints: копия точек, отсортированная по threshold_m по возрастанию.
 *
 * Статус точки:
 *  - "opened", если threshold_m <= D (точка на пороге уже открыта, а точка на 0 открыта сразу);
 *  - "next" у первой по порядку закрытой точки (только у одной; при завершённом
 *    маршруте такой точки нет);
 *  - "locked" у всех остальных закрытых.
 *
 * remaining_m точки: 0 у открытой, иначе threshold_m - D.
 *
 * Содержимое точки:
 *  - у открытой: theme как есть; photo_url через safeImageUrl; fact как есть;
 *    source_url через safeExternalUrl;
 *  - у закрытой (next и locked): theme, photo_url, fact и source_url всегда null,
 *    даже если в исходных данных они заполнены;
 *  - поля lat и lon в результат не попадают.
 *
 * Прочее: opened_count и total_count; next_checkpoint = { id, title, remaining_m }
 * точки со статусом "next" или null.
 */
export function computeProgress(
  route: JourneyRouteData,
  distanceM: number,
): JourneyProgress {
  const distance_m = Number.isFinite(distanceM)
    ? Math.max(0, Math.floor(distanceM))
    : 0;
  const length_m = route.length_m;

  const sorted = route.checkpoints
    .slice()
    .sort((a, b) => a.threshold_m - b.threshold_m);

  let nextAssigned = false;
  const checkpoints: JourneyCheckpointView[] = sorted.map((point) => {
    let status: CheckpointStatus;
    if (point.threshold_m <= distance_m) {
      status = "opened";
    } else if (!nextAssigned) {
      status = "next";
      nextAssigned = true;
    } else {
      status = "locked";
    }

    const opened = status === "opened";
    return {
      id: point.id,
      order: point.order,
      chapter_id: point.chapter_id,
      chapter_title: point.chapter_title,
      title: point.title,
      threshold_m: point.threshold_m,
      status,
      remaining_m: opened ? 0 : point.threshold_m - distance_m,
      theme: opened ? point.theme : null,
      photo_url: opened ? safeImageUrl(point.photo_url) : null,
      fact: opened ? point.fact : null,
      source_url: opened ? safeExternalUrl(point.source_url) : null,
    };
  });

  const next = checkpoints.find((point) => point.status === "next");

  return {
    distance_m,
    length_m,
    percent:
      length_m > 0
        ? Math.min(100, Math.floor((distance_m * 100) / length_m))
        : 0,
    remaining_m: Math.max(0, length_m - distance_m),
    is_completed: distance_m >= length_m,
    opened_count: checkpoints.filter((point) => point.status === "opened")
      .length,
    total_count: checkpoints.length,
    next_checkpoint: next
      ? { id: next.id, title: next.title, remaining_m: next.remaining_m }
      : null,
    checkpoints,
  };
}
