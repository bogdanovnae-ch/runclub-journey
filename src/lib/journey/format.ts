const kmFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 1,
});

/** Метры до 1000, дальше километры с запятой и без лишнего нуля. */
export function formatKm(meters: number): string {
  if (!Number.isFinite(meters)) return "0 м";
  const whole = Math.max(0, Math.round(meters));
  if (whole < 1000) return `${whole} м`;
  return `${kmFormatter.format(whole / 1000)} км`;
}

/** Формы: один, несколько, много. 11–14 всегда «много». */
export function pluralRu(
  value: number,
  forms: [string, string, string],
): string {
  const n = Number.isFinite(value) ? Math.abs(Math.trunc(value)) : 0;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return forms[2];
  const mod10 = n % 10;
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}
