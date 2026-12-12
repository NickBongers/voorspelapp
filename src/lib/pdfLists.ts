import { ListKind, ListRow, ParsedList, ProgramInfo, StrokeCode } from "@/types";
import { parseSwimTime } from "./format";

/**
 * Leest Splash Meet Manager-PDF's:
 *   - Inschrijflijst  (per programma, alle verenigingen)
 *   - Startlijst      (per programma, voorronde of finale)
 *   - Resultaten      (per programma, voorronde of finale)
 *   - "Overzicht op namen": inschrijving van één vereniging met al haar zwemmers en afstanden
 *
 * Elke kolom is in de PDF een apart tekstvak. We werken daarom met cellen per rij, niet met losse spaties.
 * Een zwemmer wordt herkend aan zijn unieke lidnummer (9 cijfers, of bijv. ZDKB/11094/08 voor buitenlandse leden).
 */

const STROKE_ALT = "vrije slag|rugslag|schoolslag|vlinderslag|wisselslag";
const STROKE_CODE: Record<string, StrokeCode> = {
  "vrije slag": "vs",
  rugslag: "ru",
  schoolslag: "ss",
  vlinderslag: "vl",
  wisselslag: "ws",
};

const ID_RE = /^(?:\d{9}|[A-Z]{2,6}\/\d+\/\d{2})$/;
const TIME_CELL = /^((?:\d{1,2}:)?\d{1,3}\.\d{2})(?:\s+[A-Za-z]{1,2})?$/;
const KIND_RE = /^(Inschrijflijst(?:en)?|Startlijst(?:en)?|Resultaten|Uitslag(?:en)?)\s+(.+)$/i;
const GENDER_RE = "Heren|Dames|Jongens|Meisjes|Mixed|Mix|Gemengd|Open";

export function normalizeRound(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  const l = t.toLowerCase();
  if (l.startsWith("voorronde")) return "Voorronde";
  if (l.includes("halve")) return "Halve finale";
  if (l.includes("finale")) return "Finale";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function kindFromWord(w: string): ListKind {
  const l = w.toLowerCase();
  if (l.startsWith("inschrijf")) return "entry";
  if (l.startsWith("start")) return "start";
  return "result";
}

function timeOf(cell: string | undefined): number | null | undefined {
  if (cell == null) return undefined;
  if (/^NT$/i.test(cell)) return null;
  const m = cell.match(TIME_CELL);
  return m ? parseSwimTime(m[1]) : undefined;
}

interface Cur extends ProgramInfo {
  relay?: boolean;
  roundSet?: boolean;
}

function parseProgramHeader(cells: string[]): (Cur & { unknown?: boolean }) | null {
  const text = cells.join(" ");
  const m = text.match(/Programmanr\.?\s*(\d+)\b(.*)$/i);
  if (!m) return null;
  const nr = parseInt(m[1], 10);
  const rest = m[2];
  if (/\d+\s*[x×]\s*\d+\s*m/i.test(rest)) {
    return { nr, round: "", distance: 0, stroke: "vs", relay: true };
  }
  const e = rest.match(new RegExp(`(?:(${GENDER_RE})\\b[\\s,]*)?(\\d+)\\s*m\\s+(${STROKE_ALT})`, "i"));
  if (!e) return { nr, round: "", distance: 0, stroke: "vs", unknown: true };
  const tail = rest.slice((e.index ?? 0) + e[0].length);
  const rm = tail.match(/(voorronde|halve finale|finale)/i);
  const info: Cur = {
    nr,
    round: rm ? normalizeRound(rm[1]) : "",
    roundSet: !!rm,
    distance: parseInt(e[2], 10),
    stroke: STROKE_CODE[e[3].toLowerCase()],
    gender: e[1] ? e[1].charAt(0).toUpperCase() + e[1].slice(1).toLowerCase() : undefined,
  };
  // Leeftijdsgroep staat op de eerste pagina in een eigen cel achter de omschrijving
  if (cells.length >= 3 && !/programmanr/i.test(cells[cells.length - 1])) info.ageGroup = cells[cells.length - 1];
  return info;
}

/** Los van pdf.js testbaar: rijen van cel-teksten (links→rechts, boven→onder). */
export function parseListRows(rows: string[][], fileName = ""): ParsedList {
  const programs = new Map<string, ProgramInfo>();
  const out: ListRow[] = [];
  const skippedRelays = new Set<number>();
  const warnings: string[] = [];

  let kind: ListKind = "unknown";
  let cur: Cur | null = null;
  let lastRound: string | undefined;
  let clubName = "";
  let clubSwimmer: { id: string; name: string } | null = null;

  const progKey = (nr: number, round: string) => `${nr}|${round.toLowerCase()}`;
  const ensureProgram = (p: ProgramInfo) => {
    const k = progKey(p.nr, p.round);
    const prev = programs.get(k);
    if (!prev) programs.set(k, { ...p });
    else {
      prev.gender = prev.gender ?? p.gender;
      prev.ageGroup = prev.ageGroup ?? p.ageGroup;
    }
  };

  for (const cells of rows) {
    if (cells.length === 0) continue;

    // 1. Programmakop
    const header = parseProgramHeader(cells);
    if (header) {
      if (header.relay) {
        skippedRelays.add(header.nr);
        cur = header;
        continue;
      }
      if (header.unknown) { cur = null; continue; }
      // Vervolgpagina van hetzelfde programma: ronde behouden
      const same = cur && cur.nr === header.nr;
      if (!header.roundSet) {
        header.round = same && cur!.round ? cur!.round : "";
        header.roundSet = same ? !!cur!.roundSet : false;
      }
      header.gender = header.gender ?? (same ? cur!.gender : undefined);
      header.ageGroup = header.ageGroup ?? (same ? cur!.ageGroup : undefined);
      cur = header;
      continue;
    }

    // 2. Soort lijst + ronde ("Resultaten Voorronde")
    let kindCell: RegExpMatchArray | null = null;
    for (const c of cells) {
      kindCell = c.match(KIND_RE);
      if (kindCell) break;
    }
    if (kindCell) {
      if (kind === "unknown" || kind === "club") kind = kindFromWord(kindCell[1]);
      lastRound = normalizeRound(kindCell[2]);
      if (cur && !cur.relay) {
        cur.round = lastRound;
        cur.roundSet = true;
      }
      continue;
    }

    // 3. "Overzicht op namen" (inschrijving van één vereniging)
    const clubCode = cells.findIndex((c) => /^\d{2}-\d{3}\s*\/\s*\d+\s*\/\s*[A-Z]{3}$/.test(c));
    if (clubCode > 0) {
      clubName = cells[0];
      continue;
    }
    if (ID_RE.test(cells[0]) && cells.some((c) => /^\d{2}\s*:$/.test(c))) {
      clubSwimmer = { id: cells[0], name: cells[1] };
      kind = "club";
    }
    if (clubSwimmer && (kind === "club")) {
      const si = cells.findIndex((c) => new RegExp(`^(\\d+)\\s+(${STROKE_ALT})$`, "i").test(c));
      if (si > 0) {
        const sm = cells[si].match(new RegExp(`^(\\d+)\\s+(${STROKE_ALT})$`, "i"))!;
        const nr = parseInt(cells[si - 1], 10);
        if (!isNaN(nr)) {
          const round = "Voorronde";
          ensureProgram({ nr, round, distance: parseInt(sm[1], 10), stroke: STROKE_CODE[sm[2].toLowerCase()] });
          const tCell = cells[si + 1];
          const t = timeOf(tCell);
          const flag = cells[si + 2];
          out.push({
            programNr: nr,
            round,
            swimmerId: clubSwimmer.id,
            name: clubSwimmer.name,
            club: clubName,
            entry: t === undefined ? null : t,
            entryNote: flag && /^L$/.test(flag) ? "L" : undefined,
          });
        }
      }
      continue;
    }

    // 4. Gewone zwemmerrij (met lidnummer)
    const idIdx = cells.findIndex((c) => ID_RE.test(c));
    if (idIdx < 0 || !cur || cur.relay) continue;
    const round = cur.round || lastRound || "Voorronde";
    ensureProgram({ nr: cur.nr, round, distance: cur.distance, stroke: cur.stroke, gender: cur.gender, ageGroup: cur.ageGroup });

    const rankStatus = /^[A-Z]{2,7}$/.test(cells[0]) && idIdx > 1 ? cells[0] : undefined;
    const textCells = cells.filter(
      (c, i) =>
        i !== idIdx &&
        !(i === 0 && rankStatus) &&
        !TIME_CELL.test(c) &&
        !/^NT$/i.test(c) &&
        !/^_+$/.test(c) &&
        !/^\d+\.?$/.test(c) &&
        !/^[+-]\d+[,.]\d+$/.test(c) &&
        !/^[A-Z]$/.test(c),
    );
    const name = textCells[0] ?? "";
    const club = textCells.slice(1).join(" ");

    const row: ListRow = { programNr: cur.nr, round, swimmerId: cells[idIdx], name, club };
    if (kind === "result") {
      const before = cells.slice(0, idIdx);
      const after = cells.slice(idIdx + 1);
      const inT = before.map(timeOf).find((t) => t !== undefined);
      row.entry = inT === undefined ? undefined : inT;
      const res = after.map((c) => (TIME_CELL.test(c) ? timeOf(c) : undefined)).find((t) => t !== undefined);
      if (res != null) row.result = res;
      else {
        row.result = null;
        row.status = rankStatus ?? after.find((c) => /^[A-Za-z]{2,7}$/.test(c)) ?? "geen tijd";
      }
    } else {
      const t = cells.map((c, i) => (i === idIdx ? undefined : timeOf(c))).find((x) => x !== undefined);
      row.entry = t === undefined ? null : t;
    }
    out.push(row);
  }

  if (kind === "unknown" && out.length > 0) kind = "start";
  if (out.length === 0 && skippedRelays.size === 0) {
    warnings.push("Geen zwemmers herkend in dit bestand.");
  }
  return { fileName, kind, programs: Array.from(programs.values()), rows: out, skippedRelays: Array.from(skippedRelays), warnings };
}

/** PDF → rijen van cellen (per pagina, boven naar beneden, links naar rechts). */
export async function readPdfRows(buf: ArrayBuffer): Promise<string[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // In de app/browser: eigen worker, als gewoon .js-bestand gebundeld door Vite (geen .mjs-MIME-problemen in de WebView).
  // In Node/tests bestaat Worker niet en gebruikt pdf.js zijn ingebouwde fallback.
  if (typeof Worker !== "undefined" && !pdfjs.GlobalWorkerOptions.workerPort) {
    const PdfWorker = (await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker")).default;
    pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  const result: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows: { y: number; items: { x: number; s: string }[] }[] = [];
    for (const it of content.items as any[]) {
      const s: string = (it.str ?? "").trim();
      if (!s) continue;
      const y = it.transform[5];
      let r = rows.find((r) => Math.abs(r.y - y) < 2.5);
      if (!r) {
        r = { y, items: [] };
        rows.push(r);
      }
      r.items.push({ x: it.transform[4], s });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      result.push(r.items.map((i) => i.s));
    }
  }
  return result;
}

export async function parseListPdf(file: File): Promise<ParsedList> {
  const rows = await readPdfRows(await file.arrayBuffer());
  return parseListRows(rows, file.name);
}
