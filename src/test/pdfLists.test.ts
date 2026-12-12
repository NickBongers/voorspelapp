// @vitest-environment node
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "fs";
import { parseListRows, readPdfRows } from "@/lib/pdfLists";

// De voorbeeld-PDF's bevatten persoonsgegevens en zitten bewust niet in de repo (zie .gitignore).
const dir = process.cwd() + "/src/test/fixtures/";
const have = existsSync(dir + "EntryList_8.pdf");

async function parse(name: string) {
  const buf = readFileSync(dir + name);
  const rows = await readPdfRows(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  return parseListRows(rows, name);
}

describe.skipIf(!have)("lijsten uit voorbeeld-PDF's", () => {
  it("inschrijflijst programma 8", async () => {
    const p = await parse("EntryList_8.pdf");
    expect(p.kind).toBe("entry");
    expect(p.programs).toEqual([{ nr: 8, round: "Voorronde", distance: 100, stroke: "ss", gender: "Heren", ageGroup: "18 en ouder" }]);
    const sbc = p.rows.filter((r) => r.club === "SBC2000");
    expect(sbc.map((r) => r.name)).toEqual(["Nick Bongers", "Tibbe Rongen", "Floris Melchers", "Simeon van de Rhee", "Niek Jansen"]);
    expect(sbc[0]).toMatchObject({ swimmerId: "199800843", entry: 66.82, programNr: 8, round: "Voorronde" });
    // Buitenlands lidnummer
    expect(p.rows.find((r) => r.name === "Tijmen Moermans")?.swimmerId).toBe("ZDKB/11094/08");
    expect(p.rows.length).toBe(51);
  });

  it("startlijst finale (incl. reserves)", async () => {
    const p = await parse("StartList_8F.pdf");
    expect(p.kind).toBe("start");
    expect(p.rows.length).toBe(18);
    expect(p.rows.every((r) => r.round === "Finale" && r.programNr === 8)).toBe(true);
    expect(p.rows.find((r) => r.name === "Nick Bongers")).toMatchObject({ entry: 68.09, club: "SBC2000" });
    expect(p.rows.find((r) => r.name === "Lars Kool")).toBeTruthy(); // reserve
  });

  it("uitslag finale", async () => {
    const p = await parse("ResultList_8F.pdf");
    expect(p.kind).toBe("result");
    expect(p.rows.length).toBe(16);
    expect(p.rows.find((r) => r.swimmerId === "199800843")).toMatchObject({ result: 67.61, entry: 68.09, round: "Finale" });
  });

  it("startlijst over twee pagina's, incl. NT en buitenlandse nummers", async () => {
    const p = await parse("StartList_84.pdf");
    expect(p.kind).toBe("start");
    expect(p.programs[0]).toMatchObject({ nr: 84, round: "Voorronde", distance: 50, stroke: "vs", gender: "Meisjes" });
    expect(p.rows.length).toBe(57); // serie 8 staat op pagina 2
    expect(p.rows.find((r) => r.name === "Rachel Suijker")?.entry).toBeNull(); // NT
    expect(p.rows.find((r) => r.swimmerId === "STA/21067/12")?.name).toBe("Emily Rutsaert");
    expect(p.rows.find((r) => r.name === "Maay-Jessica Hessels")).toMatchObject({ entry: 34.62, club: "SBC2000" });
  });

  it("uitslag voorronde: tijden, afgemeld en gedeelde plaatsen", async () => {
    const p = await parse("ResultList_84.pdf");
    expect(p.kind).toBe("result");
    expect(p.rows.length).toBe(58);
    expect(p.rows.find((r) => r.swimmerId === "201301666")).toMatchObject({ result: 30.72, entry: 34.62 });
    expect(p.rows.find((r) => r.swimmerId === "201300130")?.result).toBe(33.18);
    expect(p.rows.find((r) => r.swimmerId === "201300344")?.result).toBe(33.18); // gedeelde plaats zonder rangnummer
    expect(p.rows.find((r) => r.swimmerId === "GZVN/21367/12")?.result).toBe(29.83);
    expect(p.rows.find((r) => r.swimmerId === "201302196")).toMatchObject({ result: null, status: "AFGEM" });
    expect(p.rows.find((r) => r.swimmerId === "201203204")).toMatchObject({ result: 28.06, entry: null }); // NT-inschrijving
  });

  it("inschrijving van de vereniging (alle zwemmers, alle afstanden)", async () => {
    const p = await parse("Club_inschrijving.pdf");
    expect(p.kind).toBe("club");
    expect(p.rows.length).toBe(301);
    expect(new Set(p.rows.map((r) => r.swimmerId)).size).toBe(34);
    expect(p.rows.every((r) => r.club === "SBC2000")).toBe(true);
    const nick = p.rows.filter((r) => r.swimmerId === "199800843" && r.programNr === 8);
    expect(nick).toHaveLength(1);
    expect(nick[0].entry).toBe(66.82);
    expect(p.rows.filter((r) => r.entry === null).length).toBe(4); // NT
    expect(p.rows.some((r) => r.entryNote === "L")).toBe(true);
  });
});
