/** Formats an API date-time value for a datetime-local input in the local timezone. */
export function toDateTimeLocalValue(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Converts a datetime-local input value to an ISO UTC timestamp for the API. */
export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/** Parses YYYY-MM-DD or an ISO timestamp without shifting date-only values by timezone. */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateSafe(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }
): string {
  const date = parseDateOnly(value);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, options);
}

export function formatDateTimeValue(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatEventDateRange(
  startDate?: string | null,
  endDate?: string | null
): string {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start && !end) return "Date to be announced";

  const format = (date: Date, withYear: boolean) =>
    date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(withYear ? { year: "numeric" } : {}),
    });

  if (start && end) {
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();
    if (sameDay) return format(start, true);
    if (start.getFullYear() === end.getFullYear()) {
      return `${format(start, false)} – ${format(end, true)}`;
    }
    return `${format(start, true)} – ${format(end, true)}`;
  }

  return format((start ?? end) as Date, true);
}
