import { EventDef, StrokeCode } from "@/types";

export const STROKE_NAME: Record<StrokeCode, string> = {
  vs: "vrije slag",
  ru: "rugslag",
  ss: "schoolslag",
  vl: "vlinderslag",
  ws: "wisselslag",
};

/** 65.3 → "1:05.30", 32.5 → "32.50" */
export function formatSeconds(s: number | null | undefined): string {
  if (s == null || !isFinite(s) || s <= 0) return "—";
  const total = Math.round(s * 100);
  const hh = String(total % 100).padStart(2, "0");
  const secs = Math.floor(total / 100);
  const sec = secs % 60;
  const min = Math.floor(secs / 60);
  return min === 0 ? `${sec}.${hh}` : `${min}:${String(sec).padStart(2, "0")}.${hh}`;
}

/** "1:05.30" of "32.50" → seconden; alles anders → null */
export function parseSwimTime(s: string): number | null {
  const m = String(s).trim().match(/^(?:(\d{1,2}):)?(\d{1,3})\.(\d{2})$/);
  if (!m) return null;
  return (m[1] ? parseInt(m[1], 10) * 60 : 0) + parseInt(m[2], 10) + parseInt(m[3], 10) / 100;
}

/**
 * Rekenmachine-stijl invoer: cijfers schuiven van rechts naar links in.
 *  "10533" → "1:05.33", "3250" → "32.50", "5" → "0.05"
 */
export function digitsToDisplay(digits: string): string {
  const d = digits.replace(/\D/g, "").replace(/^0+/, "");
  if (!d) return "";
  const padded = d.padStart(3, "0");
  const cc = padded.slice(-2);
  const rest = padded.slice(0, -2);
  if (rest.length <= 2) return `${parseInt(rest, 10)}.${cc}`;
  const sec = rest.slice(-2);
  const min = rest.slice(0, -2);
  return `${parseInt(min, 10)}:${sec}.${cc}`;
}

/** Weergegeven invoer → seconden, of null als leeg/ongeldig (seconden ≥ 60 zonder minuten of ≥ 60 met minuten). */
export function displayToSeconds(display: string): number | null {
  if (!display) return null;
  const m = display.match(/^(?:(\d+):(\d{2})|(\d+))\.(\d{2})$/);
  if (!m) return null;
  const min = m[1] ? parseInt(m[1], 10) : 0;
  const sec = m[1] ? parseInt(m[2], 10) : parseInt(m[3], 10);
  if (sec >= 60) return null;
  const t = min * 60 + sec + parseInt(m[4], 10) / 100;
  return t > 0 ? t : null;
}

export function secondsToDisplay(s: number | undefined): string {
  return s ? formatSeconds(s) : "";
}

export function eventLabel(ev: EventDef): string {
  return `${ev.gender ? ev.gender + ", " : ""}${ev.distance}m ${STROKE_NAME[ev.stroke]}`;
}

export function roundOrder(round: string): number {
  const r = round.toLowerCase();
  if (r.startsWith("voorronde")) return 0;
  if (r.includes("halve")) return 1;
  if (r.includes("finale")) return 2;
  return 3;
}

export function compareEvents(a: EventDef, b: EventDef): number {
  return a.programNr - b.programNr || roundOrder(a.round) - roundOrder(b.round) || a.round.localeCompare(b.round);
}
