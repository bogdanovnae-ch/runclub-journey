/** Форматирование значений для UI. */

export function formatPace(paceSecPerKm: number | null | undefined): string {
  if (!paceSecPerKm || paceSecPerKm <= 0) return "—";
  const minutes = Math.floor(paceSecPerKm / 60);
  const seconds = Math.round(paceSecPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")} /км`;
}

export function formatDistance(distanceM: number | null | undefined): string {
  if (distanceM == null) return "—";
  if (distanceM < 1000) return `${Math.round(distanceM)} м`;
  return `${(distanceM / 1000).toFixed(distanceM % 1000 === 0 ? 0 : 1)} км`;
}

export function formatDuration(durationSec: number | null | undefined): string {
  if (!durationSec || durationSec <= 0) return "—";
  const hours = Math.floor(durationSec / 3600);
  const minutes = Math.floor((durationSec % 3600) / 60);
  const seconds = Math.round(durationSec % 60);
  if (hours > 0) {
    return `${hours} ч ${String(minutes).padStart(2, "0")} мин`;
  }
  if (minutes > 0) {
    return `${minutes} мин ${String(seconds).padStart(2, "0")} с`;
  }
  return `${seconds} с`;
}

export function formatEta(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  if (seconds < 60) return `${Math.round(seconds)} с`;
  return `${Math.round(seconds / 60)} мин`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("ru-RU", {
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return "только что";
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч назад`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays} дн назад`;
  return formatDateTime(iso);
}

export function levelLabel(level: string): string {
  switch (level) {
    case "beginner":
      return "начинающий";
    case "advanced":
      return "продвинутый";
    default:
      return "любитель";
  }
}

export function shareLocationLabel(value: string): string {
  switch (value) {
    case "off":
      return "Никому";
    case "friends":
      return "Друзьям";
    case "club":
      return "Клубу";
    default:
      return "Только в режиме «Я бегу»";
  }
}
