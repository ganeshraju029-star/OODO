/* Dates are handled as plain YYYY-MM-DD strings in local time. Constructing
   Date objects from those strings via the ISO parser would shift them into
   UTC, so every conversion here goes through explicit local components. */

export const pad = (n: number) => String(n).padStart(2, "0");

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}

export function isWeekend(iso: string): boolean {
  const day = fromISO(iso).getDay();
  return day === 0 || day === 6;
}

/** Monday-anchored week start. */
export function startOfWeek(iso: string): string {
  const d = fromISO(iso);
  const shift = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - shift);
  return isoDate(d);
}

export function weekDates(anchorISO: string): string[] {
  const start = startOfWeek(anchorISO);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** Business days between two dates, inclusive of both ends. */
export function businessDays(fromISOStr: string, toISOStr: string): number {
  if (diffDays(fromISOStr, toISOStr) < 0) return 0;
  let count = 0;
  let cursor = fromISOStr;
  while (diffDays(cursor, toISOStr) >= 0) {
    if (!isWeekend(cursor)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

export function eachDate(fromISOStr: string, toISOStr: string): string[] {
  const out: string[] = [];
  let cursor = fromISOStr;
  while (diffDays(cursor, toISOStr) >= 0) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

/* --- display ------------------------------------------------------------ */

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function fmtDate(iso: string): string {
  const d = fromISO(iso);
  return `${MONTH[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function fmtDateShort(iso: string): string {
  const d = fromISO(iso);
  return `${MONTH[d.getMonth()]} ${d.getDate()}`;
}

export function fmtDateFull(iso: string): string {
  const d = fromISO(iso);
  return `${WEEKDAY[d.getDay()]}, ${MONTH[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function fmtWeekday(iso: string): string {
  return WEEKDAY[fromISO(iso).getDay()];
}

export function fmtDayNum(iso: string): string {
  return String(fromISO(iso).getDate());
}

export function fmtMonthYear(monthKeyStr: string): string {
  const [y, m] = monthKeyStr.split("-").map(Number);
  return `${MONTH_LONG[m - 1]} ${y}`;
}

export function fmtRange(fromISOStr: string, toISOStr: string): string {
  if (fromISOStr === toISOStr) return fmtDate(fromISOStr);
  const a = fromISO(fromISOStr);
  const b = fromISO(toISOStr);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${MONTH[a.getMonth()]} ${a.getDate()}–${b.getDate()}, ${a.getFullYear()}`;
  }
  return `${fmtDateShort(fromISOStr)} – ${fmtDate(toISOStr)}`;
}

/* --- clock times (minutes from midnight) -------------------------------- */

export function fmtClock(minutes: number | null | undefined): string {
  if (minutes == null) return "—:—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

export function fmtClock24(minutes: number | null | undefined): string {
  if (minutes == null) return "--:--";
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function fmtDuration(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return "0h 00m";
  return `${Math.floor(minutes / 60)}h ${pad(Math.round(minutes % 60))}m`;
}

export function fmtHours(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

export function nowMinutes(d = new Date()): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** "3 days ago", "just now" — used for quiet activity lists. */
export function relativeFrom(isoTimestamp: string, now = new Date()): string {
  const then = new Date(isoTimestamp).getTime();
  const mins = Math.round((now.getTime() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  return months === 1 ? "last month" : `${months} months ago`;
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
