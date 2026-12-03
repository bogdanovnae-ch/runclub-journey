/**
 * Чистая логика модуля «Путешествие команды»: проверка маршрута, расчёт
 * прогресса, безопасные ссылки. Здесь нет доступа к базе, к cookies и к сети,
 * только входные данные и результат. Поэтому всё проверяется автотестами:
 *
 *   npm test
 *
 * ЭТО ЗАГОТОВКА. Реализуйте пять функций ниже так, чтобы все тесты в
 * progress.test.ts проходили. Сами тесты менять нельзя (если нашли в них
 * ошибку, напишите руководителю задачи). Новые импорты в этом файле допустимы
 * только с `import type` и только из "@/types/journey": файл должен
 * запускаться напрямую в Node без сборки.
 */
import type {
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
  void route;
  throw new Error("Не реализовано: validateRoute");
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
  void raw;
  throw new Error("Не реализовано: safeExternalUrl");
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
  void raw;
  throw new Error("Не реализовано: safeImageUrl");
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
export function parseDemoKm(raw: string | null | undefined): number | null {
  void raw;
  throw new Error("Не реализовано: parseDemoKm");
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
  void route;
  void distanceM;
  throw new Error("Не реализовано: computeProgress");
}
