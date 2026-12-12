import { Match } from "@/types";
import { eventsOfSwimmer, pairKey, playingRoster, swimmerName } from "./matchData";

export interface EventScore {
  eventKey: string;
  predicted: number;
  actual: number;
  diff: number; // absoluut verschil in seconden
  diffPer50: number; // teruggerekend naar 50 meter
}

export interface StandingRow {
  swimmerId: string;
  name: string;
  club: string;
  details: EventScore[];
  count: number; // afstanden met een resultaat
  total: number; // som van de verschillen per 50 m
  factor: number; // correctie: max. aantal afstanden / eigen aantal
  score: number | null; // total × factor, null = nog geen resultaat
}

export interface Standings {
  rows: StandingRow[];
  maxCount: number;
  complete: boolean;
  resultCount: number;
}

/**
 * Per afstand: |gok − gezwommen| / (afstand / 50). Zo tellen alle afstanden even zwaar.
 * Zwemmers met minder afstanden dan het maximum waarvoor nu een resultaat is, worden opgehoogd:
 * totaal × (max aantal / eigen aantal). Laagste score = beste gokker.
 */
export function computeStandings(match: Match): Standings {
  const rows: StandingRow[] = [];
  let maxCount = 0;
  let resultCount = 0;
  let complete = true;

  for (const id of playingRoster(match)) {
    if (!match.locked.includes(id)) {
      complete = false;
      continue;
    }
    const details: EventScore[] = [];
    for (const ev of eventsOfSwimmer(match, id)) {
      const k = pairKey(id, ev.key);
      const pred = match.predictions[k];
      const res = match.results[k];
      if (pred == null) continue;
      if (!res) {
        complete = false;
        continue;
      }
      if (res.t == null) continue; // geen tijd (DQ/afgemeld): telt niet mee
      const diff = Math.abs(pred - res.t);
      details.push({ eventKey: ev.key, predicted: pred, actual: res.t, diff, diffPer50: diff / (ev.distance / 50) });
      resultCount++;
    }
    maxCount = Math.max(maxCount, details.length);
    const total = details.reduce((a, d) => a + d.diffPer50, 0);
    rows.push({
      swimmerId: id,
      name: swimmerName(match, id),
      club: match.swimmers[id]?.club ?? "",
      details,
      count: details.length,
      total,
      factor: 1,
      score: null,
    });
  }

  for (const r of rows) {
    if (r.count > 0) {
      r.factor = maxCount / r.count;
      r.score = r.total * r.factor;
    }
  }
  rows.sort((a, b) => {
    if (a.score == null && b.score == null) return a.name.localeCompare(b.name, "nl");
    if (a.score == null) return 1;
    if (b.score == null) return -1;
    return a.score - b.score || b.count - a.count || a.name.localeCompare(b.name, "nl");
  });
  return { rows, maxCount, complete: complete && resultCount > 0, resultCount };
}
