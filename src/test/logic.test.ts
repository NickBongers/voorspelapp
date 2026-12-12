// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addLists, allFilled, applyResults, createMatch, removeSwimmer, verifyPassword } from "@/lib/matchData";
import { computeStandings } from "@/lib/scoring";
import { digitsToDisplay, displayToSeconds, formatSeconds } from "@/lib/format";
import { ListRow, ParsedList, ProgramInfo } from "@/types";

const prog = (nr: number, round: string, distance: number, stroke: any = "vs"): ProgramInfo => ({ nr, round, distance, stroke });
const row = (programNr: number, round: string, id: string, name: string, club: string, extra: Partial<ListRow> = {}): ListRow => ({
  programNr, round, swimmerId: id, name, club, ...extra,
});
const list = (kind: ParsedList["kind"], programs: ProgramInfo[], rows: ListRow[]): ParsedList => ({
  fileName: kind + ".pdf", kind, programs, rows, skippedRelays: [], warnings: [],
});

async function setup() {
  let m = await createMatch("Test", "geheim", "SBC2000");
  const programs = [prog(1, "Voorronde", 50), prog(2, "Voorronde", 100), prog(3, "Voorronde", 200, "vl")];
  const rows: ListRow[] = [];
  for (const [id, name] of [["A", "Anna"], ["B", "Bram"], ["C", "Cas"]]) {
    for (const p of programs) rows.push(row(p.nr, p.round, id, name, "SBC2000", { entry: 30 }));
  }
  rows.push(row(1, "Voorronde", "X", "Vreemd", "ANDERS", { entry: 29 }));
  m = addLists(m, [list("entry", programs, rows)]).match;
  return m;
}

describe("wachtwoord", () => {
  it("klopt alleen met het juiste wachtwoord", async () => {
    const m = await createMatch("W", "abcd", "SBC2000");
    expect(await verifyPassword(m, "abcd")).toBe(true);
    expect(await verifyPassword(m, "abce")).toBe(false);
    expect(JSON.stringify(m)).not.toContain("abcd");
  });
});

describe("lijsten toevoegen", () => {
  it("zet alleen eigen vereniging op de deelnemerslijst, de rest staat in de keuzelijst", async () => {
    const m = await setup();
    expect(m.roster.sort()).toEqual(["A", "B", "C"]);
    expect(m.swimmers["X"].club).toBe("ANDERS");
  });
  it("voorronde en finale zijn aparte onderdelen", async () => {
    let m = await setup();
    m = addLists(m, [list("start", [prog(1, "Finale", 50)], [row(1, "Finale", "A", "Anna", "SBC2000", { entry: 28 })])]).match;
    expect(Object.keys(m.events)).toContain("1|finale");
    expect(m.entries["A|1|finale"].t).toBe(28);
    expect(m.entries["A|1|voorronde"].t).toBe(30);
  });
  it("een tijd vervangt NT, niet andersom", async () => {
    let m = await setup();
    m = addLists(m, [list("entry", [prog(1, "Voorronde", 50)], [row(1, "Voorronde", "A", "Anna", "SBC2000", { entry: null })])]).match;
    expect(m.entries["A|1|voorronde"].t).toBe(30);
  });
});

describe("tijdinvoer", () => {
  it("schuift cijfers van rechts in", () => {
    expect(digitsToDisplay("5")).toBe("0.05");
    expect(digitsToDisplay("3250")).toBe("32.50");
    expect(digitsToDisplay("10533")).toBe("1:05.33");
    expect(displayToSeconds("1:05.33")).toBeCloseTo(65.33);
    expect(displayToSeconds("32.50")).toBeCloseTo(32.5);
    expect(displayToSeconds("75.00")).toBeNull(); // 75 seconden zonder minuten
    expect(displayToSeconds(digitsToDisplay("99999"))).toBeNull();
    expect(formatSeconds(65.3)).toBe("1:05.30");
  });
});

describe("tussenstand", () => {
  it("rekent verschillen terug naar 50 m", async () => {
    let m = await setup();
    m = { ...m, locked: ["A", "B", "C"] };
    // Anna: 100 m, 2 s ernaast → 1,00 per 50 m
    m.predictions = { "A|1|voorronde": 30, "A|2|voorronde": 60, "A|3|voorronde": 120, "B|1|voorronde": 30, "B|2|voorronde": 60, "B|3|voorronde": 120, "C|1|voorronde": 30, "C|2|voorronde": 60, "C|3|voorronde": 120 };
    m.results = { "A|2|voorronde": { t: 62 } };
    const s = computeStandings(m);
    expect(s.rows[0].swimmerId).toBe("A");
    expect(s.rows[0].score).toBeCloseTo(1);
    expect(s.rows[0].details[0].diffPer50).toBeCloseTo(1);
    expect(s.complete).toBe(false);
  });

  it("200 m telt per 50 m: 4 s verschil = 1,00", async () => {
    let m = await setup();
    m = { ...m, locked: ["A", "B", "C"], predictions: { "A|3|voorronde": 120 }, results: { "A|3|voorronde": { t: 124 } } };
    expect(computeStandings(m).rows.find((r) => r.swimmerId === "A")!.score).toBeCloseTo(1);
  });

  it("corrigeert voor het aantal afstanden: 6 van 9 → totaal × 1,5", async () => {
    let m = await createMatch("T", "pw", "SBC2000");
    const programs = Array.from({ length: 9 }, (_, i) => prog(i + 1, "Voorronde", 50));
    const rows: ListRow[] = [];
    for (let i = 1; i <= 9; i++) rows.push(row(i, "Voorronde", "A", "Anna", "SBC2000", { entry: 30 }));
    for (let i = 1; i <= 6; i++) rows.push(row(i, "Voorronde", "B", "Bram", "SBC2000", { entry: 30 }));
    m = addLists(m, [list("entry", programs, rows)]).match;
    m.locked = ["A", "B"];
    for (let i = 1; i <= 9; i++) { m.predictions[`A|${i}|voorronde`] = 30; m.results[`A|${i}|voorronde`] = { t: 31 }; }
    for (let i = 1; i <= 6; i++) { m.predictions[`B|${i}|voorronde`] = 30; m.results[`B|${i}|voorronde`] = { t: 31 }; }
    const s = computeStandings(m);
    const a = s.rows.find((r) => r.swimmerId === "A")!;
    const b = s.rows.find((r) => r.swimmerId === "B")!;
    expect(a.score).toBeCloseTo(9); // 9 × 1 s
    expect(b.total).toBeCloseTo(6);
    expect(b.factor).toBeCloseTo(1.5);
    expect(b.score).toBeCloseTo(9); // 6 × 1,5
    expect(s.complete).toBe(true);
  });

  it("tussentijds: corrigeert naar het maximum dat nu een resultaat heeft", async () => {
    let m = await setup();
    m = { ...m, locked: ["A", "B", "C"] };
    for (const id of ["A", "B", "C"]) for (const n of [1, 2, 3]) m.predictions[`${id}|${n}|voorronde`] = 30;
    // Anna: 3 resultaten (+1 s elk), Bram: 2 resultaten (+1 s elk), Cas: nog niets
    for (const n of [1, 2, 3]) m.results[`A|${n}|voorronde`] = { t: 31 };
    m.predictions["A|2|voorronde"] = m.predictions["B|2|voorronde"] = 30.5; // 100 m
    for (const n of [1, 2]) m.results[`B|${n}|voorronde`] = { t: 31 };
    const s = computeStandings(m);
    expect(s.maxCount).toBe(3);
    const b = s.rows.find((r) => r.swimmerId === "B")!;
    expect(b.factor).toBeCloseTo(1.5);
    expect(s.rows[s.rows.length - 1].swimmerId).toBe("C"); // zonder resultaat onderaan
    expect(s.rows[s.rows.length - 1].score).toBeNull();
  });

  it("geen tijd (DQ/afgemeld) telt niet mee, maar maakt de stand wel compleet", async () => {
    let m = await setup();
    m = { ...m, roster: ["A"], locked: ["A"] };
    m.predictions = { "A|1|voorronde": 30, "A|2|voorronde": 60, "A|3|voorronde": 120 };
    m.results = { "A|1|voorronde": { t: 31 }, "A|2|voorronde": { t: null, note: "DQ" }, "A|3|voorronde": { t: 121 } };
    const s = computeStandings(m);
    expect(s.rows[0].count).toBe(2);
    expect(s.complete).toBe(true);
  });
});

describe("uitslagen koppelen", () => {
  it("koppelt op lidnummer + programma + ronde, negeert andere zwemmers", async () => {
    let m = await setup();
    m = addLists(m, [list("start", [prog(1, "Finale", 50)], [row(1, "Finale", "A", "Anna", "SBC2000", { entry: 28 })])]).match;
    const res = list("result", [prog(1, "Finale", 50)], [
      row(1, "Finale", "A", "Anna", "SBC2000", { result: 27.5 }),
      row(1, "Finale", "X", "Vreemd", "ANDERS", { result: 26 }),
    ]);
    const { match, summaries } = applyResults(m, [res]);
    expect(match.results["A|1|finale"].t).toBe(27.5);
    expect(match.results["A|1|voorronde"]).toBeUndefined();
    expect(summaries[0].otherSwimmers).toBe(1);
  });
  it("valt terug op het enige onderdeel in dat programma als de ronde niet past", async () => {
    const m = await setup();
    const res = list("result", [prog(2, "Finale", 100)], [row(2, "Finale", "B", "Bram", "SBC2000", { result: 59 })]);
    expect(applyResults(m, [res]).match.results["B|2|voorronde"].t).toBe(59);
  });
  it("afgemeld wordt 'geen tijd'", async () => {
    const m = await setup();
    const res = list("result", [prog(1, "Voorronde", 50)], [row(1, "Voorronde", "C", "Cas", "SBC2000", { result: null, status: "AFGEM" })]);
    expect(applyResults(m, [res]).match.results["C|1|voorronde"]).toMatchObject({ t: null, note: "AFGEM" });
  });
  it("verwijderen van een zwemmer wist ook zijn gokken en uitslagen", async () => {
    let m = await setup();
    m = { ...m, predictions: { "A|1|voorronde": 30, "B|1|voorronde": 30 }, results: { "A|1|voorronde": { t: 31 } }, locked: ["A", "B"] };
    m = removeSwimmer(m, "A");
    expect(Object.keys(m.predictions)).toEqual(["B|1|voorronde"]);
    expect(m.results).toEqual({});
    expect(m.roster).not.toContain("A");
    expect(allFilled(m)).toBe(false); // C is nog niet ingevuld
  });
});
