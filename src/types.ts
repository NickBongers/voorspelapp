export type StrokeCode = "vs" | "ru" | "ss" | "vl" | "ws";

/** Eén onderdeel van de wedstrijd: een programmanummer in een bepaalde ronde (voorronde en finale tellen apart). */
export interface EventDef {
  key: string; // `${programNr}|${ronde in kleine letters}`
  programNr: number;
  round: string; // "Voorronde" | "Finale" | ...
  distance: number;
  stroke: StrokeCode;
  gender?: string; // Heren, Dames, Jongens, Meisjes, ...
  ageGroup?: string;
}

export interface PoolSwimmer {
  id: string; // uniek lidnummer, bijv. 199800843 of ZDKB/11094/08
  name: string;
  club: string;
}

export interface EntryInfo {
  t: number | null; // inschrijftijd in seconden, null = NT
  note?: string; // "L" = lange-baantijd
}

export interface ResultInfo {
  t: number | null; // gezwommen tijd, null = geen tijd (DQ, afgemeld, ...)
  note?: string;
  file?: string;
}

export interface Match {
  id: string;
  name: string;
  club: string; // eigen vereniging, bijv. SBC2000
  createdAt: number;
  pw: { salt: string; hash: string };
  stage: "setup" | "active";
  events: Record<string, EventDef>;
  swimmers: Record<string, PoolSwimmer>; // alle zwemmers uit de geüploade lijsten
  entries: Record<string, EntryInfo>; // `${swimmerId}|${eventKey}`
  roster: string[]; // deelnemende zwemmers
  locked: string[]; // zwemmers waarvan de gokken zijn opgeslagen
  predictions: Record<string, number>; // `${swimmerId}|${eventKey}` -> seconden
  results: Record<string, ResultInfo>;
}

export type ListKind = "entry" | "start" | "result" | "club" | "unknown";

export interface ProgramInfo {
  nr: number;
  round: string;
  distance: number;
  stroke: StrokeCode;
  gender?: string;
  ageGroup?: string;
}

export interface ListRow {
  programNr: number;
  round: string;
  swimmerId: string;
  name: string;
  club: string;
  entry?: number | null; // inschrijftijd (null = NT)
  entryNote?: string;
  result?: number | null; // gezwommen tijd (alleen uitslagen)
  status?: string; // bijv. AFGEM, DQ
}

export interface ParsedList {
  fileName: string;
  kind: ListKind;
  programs: ProgramInfo[];
  rows: ListRow[];
  skippedRelays: number[];
  warnings: string[];
}
