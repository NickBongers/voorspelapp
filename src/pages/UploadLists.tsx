import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, FileText, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Shell from "@/components/Shell";
import { SetupGuard } from "@/lib/guard";
import { useMatch } from "@/state/MatchesContext";
import { parseListPdf } from "@/lib/pdfLists";
import { addLists, playingRoster } from "@/lib/matchData";
import { ParsedList } from "@/types";

const KIND_LABEL: Record<ParsedList["kind"], string> = {
  entry: "Inschrijflijst",
  start: "Startlijst",
  club: "Inschrijving van een vereniging",
  result: "Uitslag",
  unknown: "Onbekend",
};

interface Report {
  fileName: string;
  ok: boolean;
  text: string;
  detail?: string;
}

export default function UploadLists() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready, save } = useMatch(id);
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0 || !match) return;
    setBusy(true);
    const parsed: ParsedList[] = [];
    const next: Report[] = [];
    for (const f of Array.from(files)) {
      try {
        const p = await parseListPdf(f);
        if (p.kind === "result") {
          next.push({ fileName: f.name, ok: false, text: "Dit is een uitslag.", detail: "Uitslagen upload je later via ‘Resultaten uploaden’ in het wedstrijdmenu." });
        } else if (p.rows.length === 0) {
          next.push({ fileName: f.name, ok: false, text: p.skippedRelays.length ? "Alleen estafettes gevonden; die worden niet gebruikt." : "Geen zwemmers gevonden in dit bestand." });
        } else parsed.push(p);
      } catch (err: any) {
        next.push({ fileName: f.name, ok: false, text: "Kon dit bestand niet lezen.", detail: err?.message });
      }
    }
    if (parsed.length > 0) {
      const { match: updated, summaries } = addLists(match, parsed);
      await save(updated);
      for (const s of summaries) {
        next.push({
          fileName: s.fileName,
          ok: true,
          text: `${KIND_LABEL[s.kind]} · programma ${s.programs.join(", ")}`,
          detail: `${s.swimmers} zwemmers gevonden, waarvan ${s.ownSwimmers} van ${match.club}`,
        });
      }
    }
    setReports((r) => [...next, ...r]);
    setBusy(false);
  }

  const playing = playingRoster(match).length;
  const poolSize = Object.keys(match.swimmers).length;
  const canContinue = poolSize > 0;

  return (
    <SetupGuard match={match}>
      <Shell title="Lijsten uploaden" subtitle={match.name} back={match.stage === "active" ? `/m/${match.id}/edit` : `/m/${match.id}`}>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm text-muted-foreground">
              Upload inschrijflijsten of startlijsten als PDF. Dat kan één lijst van een vereniging zijn met al haar zwemmers, de
              lijst van alle deelnemers, of de lijsten per programma. Je kunt meerdere bestanden tegelijk kiezen.
              Alleen zwemmers van <strong>{match.club}</strong> worden automatisch geselecteerd.
            </p>
            <label className="block">
              <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:bg-accent/30 transition cursor-pointer">
                {busy ? <Loader2 className="w-8 h-8 mx-auto mb-2 text-primary animate-spin" /> : <FileText className="w-8 h-8 mx-auto mb-2 text-primary" />}
                <p className="font-medium">{busy ? "Bezig met lezen…" : "Kies PDF-bestanden"}</p>
                <p className="text-sm text-muted-foreground mt-1">Meerdere bestanden mogelijk</p>
                <input
                  type="file"
                  multiple
                  accept=".pdf,application/pdf"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => {
                    onFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            </label>
          </CardContent>
        </Card>

        {reports.map((r, i) => (
          <Alert key={i} variant={r.ok ? "default" : "destructive"} className={r.ok ? "border-success/50 bg-success/10" : undefined}>
            {r.ok ? <CheckCircle2 className="w-4 h-4 text-success" /> : <AlertCircle className="w-4 h-4" />}
            <AlertTitle className="break-all">{r.fileName}</AlertTitle>
            <AlertDescription className="text-sm">
              <div>{r.text}</div>
              {r.detail && <div className="text-muted-foreground">{r.detail}</div>}
            </AlertDescription>
          </Alert>
        ))}

        {poolSize > 0 && (
          <p className="text-sm text-muted-foreground text-center">
            Totaal: {Object.keys(match.events).length} onderdelen, {poolSize} zwemmers gevonden, {playing} van {match.club} geselecteerd.
          </p>
        )}
        <Button size="lg" className="w-full" disabled={!canContinue || busy} onClick={() => nav(`/m/${match.id}/swimmers`)}>
          Doorgaan
        </Button>
      </Shell>
    </SetupGuard>
  );
}
