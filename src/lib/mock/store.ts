import { buildSeedDb } from "./seed";
import type { Db } from "./types";

/**
 * Mock-хранилище в памяти процесса.
 * Живёт в globalThis, чтобы переживать hot reload в dev-режиме.
 * Заменяется на реальную БД без изменения route handlers: доступ к данным
 * идёт только через src/lib/mock/repo.ts.
 */
const globalStore = globalThis as typeof globalThis & {
  __runclubDb?: Db;
};

export function getDb(): Db {
  if (!globalStore.__runclubDb) {
    globalStore.__runclubDb = buildSeedDb();
  }
  return globalStore.__runclubDb;
}

/** Пересоздать данные из сидов (используется в /api/v1/dev/reset). */
export function resetDb(): Db {
  globalStore.__runclubDb = buildSeedDb();
  return globalStore.__runclubDb;
}
