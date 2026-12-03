import { NextResponse } from "next/server";

import type { ApiErrorBody } from "@/types/api";

export const SESSION_COOKIE = "runclub_session";

/** Успешный ответ. */
export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

/** Ошибка в едином формате из docs/API.md. */
export function fail(
  status: number,
  code: string,
  message: string,
): NextResponse {
  const body: ApiErrorBody = { error: { code, message } };
  return NextResponse.json(body, { status });
}

export const unauthorized = () =>
  fail(401, "UNAUTHORIZED", "Требуется вход в аккаунт");

export const notFound = (message = "Объект не найден") =>
  fail(404, "NOT_FOUND", message);

export const badRequest = (message: string, code = "VALIDATION_ERROR") =>
  fail(400, code, message);

export const forbidden = (message = "Недостаточно прав") =>
  fail(403, "FORBIDDEN", message);

/** Безопасный разбор JSON-тела запроса. */
export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function numberParam(
  params: URLSearchParams,
  key: string,
): number | undefined {
  const raw = params.get(key);
  if (raw == null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

export function stringParam(
  params: URLSearchParams,
  key: string,
): string | undefined {
  const raw = params.get(key);
  return raw == null || raw === "" ? undefined : raw;
}
