/**
 * Приёмочные тесты логики модуля «Путешествие команды».
 * Запуск: npm test
 *
 * Файл менять нельзя. Он описывает правила из ТЗ в виде проверок:
 * задача по логике считается выполненной, когда все тесты зелёные.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  JourneyCheckpointData,
  JourneyRouteData,
} from "../../types/journey.ts";
import routeJson from "./moscow-series.json" with { type: "json" };
import {
  computeProgress,
  parseDemoKm,
  safeExternalUrl,
  safeImageUrl,
  validateRoute,
} from "./progress.ts";

function point(
  id: string,
  order: number,
  threshold: number,
  extra: Partial<JourneyCheckpointData> = {},
): JourneyCheckpointData {
  return {
    id,
    order,
    chapter_id: "ch1",
    chapter_title: "Глава 1",
    title: `Точка ${id}`,
    theme: `Тема ${id}`,
    threshold_m: threshold,
    lat: 55.75,
    lon: 37.61,
    photo_url: `/journey/${id}.jpg`,
    fact: `Факт ${id}`,
    source_url: `https://example.org/${id}`,
    ...extra,
  };
}

/** Маршрут из примера в ТЗ: длина 20 км, точки на 0, 5, 10 и 20 км. */
function makeRoute(): JourneyRouteData {
  return {
    id: "test-route",
    title: "Тестовый маршрут",
    city: "Москва",
    length_m: 20000,
    measured: true,
    checkpoints: [
      point("a", 1, 0),
      point("b", 2, 5000),
      point("c", 3, 10000),
      point("d", 4, 20000),
    ],
  };
}

const statuses = (route: JourneyRouteData, d: number) =>
  computeProgress(route, d).checkpoints.map((c) => c.status);

describe("validateRoute", () => {
  it("принимает корректный маршрут", () => {
    assert.deepEqual(validateRoute(makeRoute()), []);
  });

  it("принимает файл данных moscow-series.json: 16 точек в 4 главах", () => {
    const route = routeJson as unknown as JourneyRouteData;
    assert.deepEqual(validateRoute(route), []);
    assert.equal(route.checkpoints.length, 16);
    assert.equal(new Set(route.checkpoints.map((c) => c.chapter_id)).size, 4);
  });

  it("отклоняет длину маршрута 0, отрицательную и дробную", () => {
    for (const length of [0, -5, 1000.5]) {
      const route = { ...makeRoute(), length_m: length };
      assert.ok(validateRoute(route).length > 0, `length_m=${length}`);
    }
  });

  it("отклоняет маршрут без точек", () => {
    assert.ok(validateRoute({ ...makeRoute(), checkpoints: [] }).length > 0);
  });

  it("отклоняет порог меньше 0 и больше длины", () => {
    for (const bad of [-1, 20001]) {
      const route = makeRoute();
      route.checkpoints[1] = point("b", 2, bad);
      assert.ok(validateRoute(route).length > 0, `threshold=${bad}`);
    }
  });

  it("отклоняет одинаковые пороги у разных точек", () => {
    const route = makeRoute();
    route.checkpoints[2] = point("c", 3, 5000);
    assert.ok(validateRoute(route).length > 0);
  });

  it("отклоняет дробный порог", () => {
    const route = makeRoute();
    route.checkpoints[1] = point("b", 2, 5000.5);
    assert.ok(validateRoute(route).length > 0);
  });

  it("отклоняет маршрут, где последняя точка не на длине маршрута", () => {
    const route = makeRoute();
    route.checkpoints[3] = point("d", 4, 19000);
    assert.ok(validateRoute(route).length > 0);
  });

  it("отклоняет повторяющийся id точки", () => {
    const route = makeRoute();
    route.checkpoints[2] = point("b", 3, 10000);
    assert.ok(validateRoute(route).length > 0);
  });

  it("отклоняет пустое название точки", () => {
    const route = makeRoute();
    route.checkpoints[1] = point("b", 2, 5000, { title: "   " });
    assert.ok(validateRoute(route).length > 0);
  });
});

describe("computeProgress: расчёт по примеру из ТЗ (раздел «Пример для проверки»)", () => {
  it("команда А: 4 км, 20 %, открыта только точка на 0", () => {
    const p = computeProgress(makeRoute(), 4000);
    assert.equal(p.distance_m, 4000);
    assert.equal(p.percent, 20);
    assert.equal(p.remaining_m, 16000);
    assert.equal(p.is_completed, false);
    assert.deepEqual(statuses(makeRoute(), 4000), [
      "opened",
      "next",
      "locked",
      "locked",
    ]);
    assert.deepEqual(p.next_checkpoint, {
      id: "b",
      title: "Точка b",
      remaining_m: 1000,
    });
    assert.equal(p.opened_count, 1);
    assert.equal(p.total_count, 4);
  });

  it("принято ещё 7 км: 11 км, 55 %, открыты точки на 5 и 10 км", () => {
    const p = computeProgress(makeRoute(), 11000);
    assert.equal(p.percent, 55);
    assert.deepEqual(statuses(makeRoute(), 11000), [
      "opened",
      "opened",
      "opened",
      "next",
    ]);
    assert.equal(p.next_checkpoint?.id, "d");
    assert.equal(p.next_checkpoint?.remaining_m, 9000);
  });

  it("принято ещё 11 км: 22 км, 100 %, осталось 0, маршрут завершён", () => {
    const p = computeProgress(makeRoute(), 22000);
    assert.equal(p.percent, 100);
    assert.equal(p.remaining_m, 0);
    assert.equal(p.is_completed, true);
    assert.deepEqual(statuses(makeRoute(), 22000), [
      "opened",
      "opened",
      "opened",
      "opened",
    ]);
    assert.equal(p.next_checkpoint, null);
    assert.equal(p.opened_count, 4);
  });

  it("7 км аннулированы: 15 км, 75 %, финальная точка снова закрыта", () => {
    const p = computeProgress(makeRoute(), 15000);
    assert.equal(p.percent, 75);
    assert.equal(p.is_completed, false);
    assert.equal(p.checkpoints[3].status, "next");
    assert.equal(p.checkpoints[3].remaining_m, 5000);
  });
});

describe("computeProgress: граничные случаи", () => {
  it("D = 0: открыта точка на 0, остальные закрыты", () => {
    const p = computeProgress(makeRoute(), 0);
    assert.equal(p.percent, 0);
    assert.equal(p.remaining_m, 20000);
    assert.deepEqual(statuses(makeRoute(), 0), [
      "opened",
      "next",
      "locked",
      "locked",
    ]);
  });

  it("точка открывается ровно на пороге: 5000 м открывает точку на 5000", () => {
    assert.equal(computeProgress(makeRoute(), 5000).checkpoints[1].status, "opened");
    assert.equal(computeProgress(makeRoute(), 4999).checkpoints[1].status, "next");
  });

  it("дробное D округляется вниз: 4999.9 м ещё не открывает точку на 5000", () => {
    const p = computeProgress(makeRoute(), 4999.9);
    assert.equal(p.distance_m, 4999);
    assert.equal(p.checkpoints[1].status, "next");
  });

  it("100 % только при D >= L: 19999 м даёт 99 %", () => {
    const p = computeProgress(makeRoute(), 19999);
    assert.equal(p.percent, 99);
    assert.equal(p.is_completed, false);
    const done = computeProgress(makeRoute(), 20000);
    assert.equal(done.percent, 100);
    assert.equal(done.is_completed, true);
  });

  it("избыток не переносится: огромное D даёт 100 % и остаток 0", () => {
    const p = computeProgress(makeRoute(), 1_000_000_000);
    assert.equal(p.percent, 100);
    assert.equal(p.remaining_m, 0);
    assert.equal(p.checkpoints.every((c) => c.status === "opened"), true);
  });

  it("некорректное D (отрицательное, NaN, Infinity) считается нулём", () => {
    for (const bad of [-100, Number.NaN, Number.POSITIVE_INFINITY]) {
      const p = computeProgress(makeRoute(), bad);
      assert.equal(p.distance_m, 0, `D=${bad}`);
      assert.equal(p.percent, 0, `D=${bad}`);
    }
  });

  it("процент считается вниз целыми: L=30500", () => {
    const route = routeJson as unknown as JourneyRouteData;
    assert.equal(computeProgress(route, 304).percent, 0);
    assert.equal(computeProgress(route, 305).percent, 1);
    assert.equal(computeProgress(route, 15250).percent, 50);
    assert.equal(computeProgress(route, 30499).percent, 99);
    assert.equal(computeProgress(route, 30500).percent, 100);
  });

  it("точки возвращаются по возрастанию порога, даже если во входе они перемешаны", () => {
    const route = makeRoute();
    route.checkpoints = [route.checkpoints[2], route.checkpoints[0], route.checkpoints[3], route.checkpoints[1]];
    const ids = computeProgress(route, 0).checkpoints.map((c) => c.id);
    assert.deepEqual(ids, ["a", "b", "c", "d"]);
  });

  it("у всех закрытых точек remaining_m = порог минус D", () => {
    const p = computeProgress(makeRoute(), 4000);
    assert.deepEqual(
      p.checkpoints.map((c) => c.remaining_m),
      [0, 1000, 6000, 16000],
    );
  });

  it("статус next ровно один, пока маршрут не завершён", () => {
    for (const d of [0, 1, 4999, 5000, 9999, 10000, 19999]) {
      const count = statuses(makeRoute(), d).filter((s) => s === "next").length;
      assert.equal(count, 1, `D=${d}`);
    }
    assert.equal(
      statuses(makeRoute(), 20000).filter((s) => s === "next").length,
      0,
    );
  });

  it("не изменяет переданный маршрут", () => {
    const route = makeRoute();
    const before = structuredClone(route);
    computeProgress(route, 12000);
    assert.deepEqual(route, before);
  });
});

describe("computeProgress: содержимое закрытых точек не раскрывается", () => {
  it("у закрытых точек theme, photo_url, fact и source_url равны null", () => {
    const p = computeProgress(makeRoute(), 4000);
    for (const c of p.checkpoints.filter((x) => x.status !== "opened")) {
      assert.equal(c.theme, null, c.id);
      assert.equal(c.photo_url, null, c.id);
      assert.equal(c.fact, null, c.id);
      assert.equal(c.source_url, null, c.id);
    }
  });

  it("у открытых точек содержимое сохраняется", () => {
    const c = computeProgress(makeRoute(), 6000).checkpoints[1];
    assert.equal(c.status, "opened");
    assert.equal(c.theme, "Тема b");
    assert.equal(c.photo_url, "/journey/b.jpg");
    assert.equal(c.fact, "Факт b");
    assert.equal(c.source_url, "https://example.org/b");
  });

  it("в результат не попадают координаты и посторонние поля", () => {
    const p = computeProgress(makeRoute(), 20000);
    for (const c of p.checkpoints) {
      assert.equal("lat" in c, false);
      assert.equal("lon" in c, false);
    }
    const text = JSON.stringify(computeProgress(makeRoute(), 0));
    assert.equal(text.includes("Факт b"), false);
    assert.equal(text.includes("example.org/b"), false);
    assert.equal(text.includes("/journey/b.jpg"), false);
  });

  it("небезопасная ссылка на источник у открытой точки заменяется на null", () => {
    const route = makeRoute();
    route.checkpoints[0] = point("a", 1, 0, {
      source_url: "javascript:alert(1)",
      photo_url: "data:text/html;base64,AAAA",
    });
    const c = computeProgress(route, 0).checkpoints[0];
    assert.equal(c.source_url, null);
    assert.equal(c.photo_url, null);
  });

  it("пустые значения у открытой точки остаются null", () => {
    const route = makeRoute();
    route.checkpoints[0] = point("a", 1, 0, {
      photo_url: null,
      fact: null,
      source_url: null,
    });
    const c = computeProgress(route, 0).checkpoints[0];
    assert.equal(c.photo_url, null);
    assert.equal(c.fact, null);
    assert.equal(c.source_url, null);
  });
});

describe("safeExternalUrl", () => {
  it("пропускает http и https и обрезает пробелы", () => {
    assert.equal(safeExternalUrl("https://example.com/a?b=1"), "https://example.com/a?b=1");
    assert.equal(safeExternalUrl("http://example.com"), "http://example.com");
    assert.equal(
      safeExternalUrl("  https://example.com/a?b=1 "),
      "https://example.com/a?b=1",
    );
  });

  it("отклоняет всё остальное", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "   ",
      "not a url",
      "//evil.com",
      "/relative/path",
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html;base64,AAAA",
      "ftp://example.com/file",
      "mailto:a@b.c",
    ]) {
      assert.equal(safeExternalUrl(bad), null, String(bad));
    }
  });
});

describe("safeImageUrl", () => {
  it("пропускает путь внутри сайта и http, https", () => {
    assert.equal(safeImageUrl("/journey/a.jpg"), "/journey/a.jpg");
    assert.equal(safeImageUrl(" /journey/a.jpg "), "/journey/a.jpg");
    assert.equal(safeImageUrl("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
    assert.equal(safeImageUrl("http://cdn.example.com/a.jpg"), "http://cdn.example.com/a.jpg");
  });

  it("отклоняет всё остальное", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "   ",
      "journey/a.jpg",
      "//evil.com/a.jpg",
      "javascript:alert(1)",
      "data:image/svg+xml;base64,AAAA",
      "ftp://example.com/a.jpg",
    ]) {
      assert.equal(safeImageUrl(bad), null, String(bad));
    }
  });
});

describe("parseDemoKm", () => {
  it("переводит километры в метры, принимает точку и запятую", () => {
    assert.equal(parseDemoKm("12.5"), 12500);
    assert.equal(parseDemoKm("12,5"), 12500);
    assert.equal(parseDemoKm("0"), 0);
    assert.equal(parseDemoKm("30"), 30000);
    assert.equal(parseDemoKm(" 7 "), 7000);
  });

  it("округляет до целых метров", () => {
    assert.equal(parseDemoKm("0.0004"), 0);
    assert.equal(parseDemoKm("1.2345"), 1235);
  });

  it("отклоняет мусор и слишком большие значения", () => {
    for (const bad of [null, undefined, "", "abc", "-3", "1e3", "12 км", "1001", "NaN", "Infinity"]) {
      assert.equal(parseDemoKm(bad), null, String(bad));
    }
    assert.equal(parseDemoKm("1000"), 1_000_000);
  });
});
