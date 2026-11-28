import { REPORTING_WINDOW_HOURS } from "./config.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Shift a YYYY-MM-DD date by whole days. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Today's date in India. */
export function todayInIndia(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export interface Deadline {
  /** The safe deadline as an instant. */
  at: Date;
  /** Whole hours left, never below zero. */
  hoursLeft: number;
  passed: boolean;
  /**
   * The safe deadline has passed, but by less than a day. The scheme counts 72 hours from when
   * the damage happened, which is later than the start of the day, so the farmer may still be on time.
   */
  mayStillBeOnTime: boolean;
  /** "18 Nov 2026, 11:59 PM IST": the last minute before the deadline, so the date can't be misread. */
  label: string;
}

/**
 * The safe deadline to report a loss: 72 hours counted from the START of the
 * loss day in India time. The scheme counts from when the damage happened, which
 * is later in the day, so a notice sent before this time is never late.
 */
export function reportingDeadline(lossDate: string, now: Date): Deadline {
  const startOfLossDayUtc = new Date(`${lossDate}T00:00:00Z`).getTime() - IST_OFFSET_MS;
  const at = new Date(startOfLossDayUtc + REPORTING_WINDOW_HOURS * HOUR_MS);
  const msLeft = at.getTime() - now.getTime();
  return {
    at,
    hoursLeft: Math.max(0, Math.floor(msLeft / HOUR_MS)),
    passed: msLeft <= 0,
    mayStillBeOnTime: msLeft <= 0 && msLeft > -24 * HOUR_MS,
    // "12:00 AM on 29 Nov" reads as "during 29 Nov"; "11:59 PM on 28 Nov" can't be misread.
    label: formatIst(new Date(at.getTime() - 60_000)),
  };
}

export function formatIst(d: Date): string {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const h24 = ist.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${ist.getUTCDate()} ${months[ist.getUTCMonth()]} ${ist.getUTCFullYear()}, ${h12}:${mm} ${h24 < 12 ? "AM" : "PM"} IST`;
}

/** "2025-09-26" -> "26 Sep 2025" */
export function formatDate(date: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${months[(m ?? 1) - 1]} ${y}`;
}
