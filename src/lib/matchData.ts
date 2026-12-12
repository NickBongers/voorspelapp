import { EventDef, Match, ParsedList, PoolSwimmer } from "@/types";
import { compareEvents, eventLabel } from "./format";

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export const evKey = (nr: number, round: string) => `${nr}|${round.toLowerCase()}`;
export const pairKey = (swimmerId: string, eventKey: string) => `${swimmerId}|${eventKey}`;

// ---------- wachtwoord ----------

function randomId(): string {
  const c: Crypto | undefined = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createMatch(name: string, password: string, club: string): Promise<Match> {
  const salt = randomId();
  return {
    id: randomId(),
    name: name.trim(),
    club: club.trim() || "SBC2000",
    createdAt: Date.now(),
    pw: { salt, hash: await hashPassword(password, salt) },
    stage: "setup",
    events: {},
    swimmers: {},
    entries: {},
    roster: [],
    locked: [],
    predictions: {},
    results: {},
  };
}

export async function verifyPassword(match: Match, password: string): Promise<boolean> {
  return (await hashPassword(password, match.pw.salt)) === match.pw.hash;
}

// ---------- lijsten toevoegen ----------

export interface AddSummary {
  fileName: string;
  kind: ParsedList["kind"];
  programs: string[];
  swimmers: number;
  ownSwimmers: number;
  skippedRelays: number[];
}

/** Voeg inschrijf-/startlijsten toe. Zwemmers van de eigen vereniging komen automatisch op de deelnemerslijst. */
export function addLists(match: Match, lists: ParsedList[]): { match: Match; summaries: AddSummary[] } {
  const m: Match = {
    ...match,
    events: { ...match.events },
    swimmers: { ...match.swimmers },
    entries: { ...match.entries },
    roster: [...match.roster],
  };
  const summaries: AddSummary[] = [];
  const own = norm(m.club);

  for (const list of lists) {
    if (list.kind === "result") continue;
    for (const p of list.programs) {
      const key = evKey(p.nr, p.round);
      const prev = m.events[key];
      m.events[key] = {
        key,
        programNr: p.nr,
        round: p.round,
        distance: p.distance,
        stroke: p.stroke,
        gender: prev?.gender ?? p.gender,
        ageGroup: prev?.ageGroup ?? p.ageGroup,
      };
    }
    const seen = new Set<string>();
    const ownSeen = new Set<string>();
    for (const r of list.rows) {
      const key = evKey(r.programNr, r.round);
      if (!m.events[key]) continue;
      const prevS = m.swimmers[r.swimmerId];
      const sw: PoolSwimmer = {
        id: r.swimmerId,
        name: prevS?.name || r.name,
        club: prevS?.club || r.club,
      };
      m.swimmers[r.swimmerId] = sw;
      seen.add(r.swimmerId);

      const pk = pairKey(r.swimmerId, key);
      const prev = m.entries[pk];
      const t = r.entry ?? null;
      if (!prev || (prev.t == null && t != null)) {
        m.entries[pk] = { t, note: r.entryNote };
      }
      if (norm(sw.club) === own) {
        ownSeen.add(sw.id);
        if (!m.roster.includes(sw.id)) m.roster.push(sw.id);
      }
    }
    summaries.push({
      fileName: list.fileName,
      kind: list.kind,
      programs: list.programs.map((p) => `${p.nr} ${p.round}`),
      swimmers: seen.size,
      ownSwimmers: ownSeen.size,
      skippedRelays: list.skippedRelays,
    });
  }
  return { match: m, summaries };
}

// ---------- afgeleide gegevens ----------

export function eventsOfSwimmer(match: Match, swimmerId: string): EventDef[] {
  const prefix = swimmerId + "|";
  const out: EventDef[] = [];
  for (const k of Object.keys(match.entries)) {
    if (!k.startsWith(prefix)) continue;
    const ev = match.events[k.slice(prefix.length)];
    if (ev) out.push(ev);
  }
  return out.sort(compareEvents);
}

/** Zwemmers zonder afstanden kunnen niet gokken en tellen daarom niet mee. */
export function playingRoster(match: Match): string[] {
  return match.roster.filter((id) => eventsOfSwimmer(match, id).length > 0);
}

export function pendingSwimmers(match: Match): string[] {
  return playingRoster(match).filter((id) => !match.locked.includes(id));
}

export function allFilled(match: Match): boolean {
  return playingRoster(match).length > 0 && pendingSwimmers(match).length === 0;
}

export function swimmerName(match: Match, id: string): string {
  return match.swimmers[id]?.name ?? id;
}

export function sortedRoster(match: Match, ids = match.roster): string[] {
  return [...ids].sort((a, b) => swimmerName(match, a).localeCompare(swimmerName(match, b), "nl"));
}

export function removeSwimmer(match: Match, id: string): Match {
  const drop = (rec: Record<string, any>) =>
    Object.fromEntries(Object.entries(rec).filter(([k]) => !k.startsWith(id + "|")));
  return {
    ...match,
    roster: match.roster.filter((x) => x !== id),
    locked: match.locked.filter((x) => x !== id),
    predictions: drop(match.predictions),
    results: drop(match.results),
  };
}

export function addSwimmer(match: Match, id: string): Match {
  return match.roster.includes(id) ? match : { ...match, roster: [...match.roster, id] };
}

// ---------- uitslagen koppelen ----------

export interface ResultSummary {
  fileName: string;
  programs: string[];
  matched: { name: string; label: string; t: number | null; status?: string }[];
  otherSwimmers: number; // zwemmers in de uitslag die niet meedoen
  unknown: string[]; // eigen zwemmers waarvan de afstand niet bij een gok past
}

/**
 * Koppel uitslagen aan de gokken van de deelnemers.
 * Sleutel: lidnummer + programmanummer + ronde. Is de ronde onbekend (bijv. rechtstreekse finale)
 * dan wordt gekoppeld op het enige onderdeel dat de zwemmer in dat programma heeft.
 */
export function applyResults(match: Match, lists: ParsedList[]): { match: Match; summaries: ResultSummary[] } {
  const m: Match = { ...match, results: { ...match.results } };
  const summaries: ResultSummary[] = [];

  for (const list of lists) {
    if (list.kind !== "result") continue;
    const s: ResultSummary = {
      fileName: list.fileName,
      programs: list.programs.map((p) => `${p.nr} ${p.round}`),
      matched: [],
      otherSwimmers: 0,
      unknown: [],
    };
    for (const r of list.rows) {
      if (!m.roster.includes(r.swimmerId)) {
        s.otherSwimmers++;
        continue;
      }
      let key = evKey(r.programNr, r.round);
      if (!m.entries[pairKey(r.swimmerId, key)]) {
        const sameProgram = eventsOfSwimmer(m, r.swimmerId).filter((e) => e.programNr === r.programNr);
        if (sameProgram.length === 1) key = sameProgram[0].key;
        else {
          s.unknown.push(swimmerName(m, r.swimmerId));
          continue;
        }
      }
      m.results[pairKey(r.swimmerId, key)] = { t: r.result ?? null, note: r.status, file: list.fileName };
      s.matched.push({
        name: swimmerName(m, r.swimmerId),
        label: `${eventLabel(m.events[key])} · ${m.events[key].round}`,
        t: r.result ?? null,
        status: r.status,
      });
    }
    summaries.push(s);
  }
  return { match: m, summaries };
}
