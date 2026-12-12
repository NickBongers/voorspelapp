import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, FileText, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Shell from "@/components/Shell";
import { useMatch } from "@/state/MatchesContext";
import { parseListPdf } from "@/lib/pdfLists";
import { allFilled, applyResults, ResultSummary } from "@/lib/matchData";
import { formatSeconds } from "@/lib/format";
import { ParsedList } from "@/types";

interface Report {
  fileName: string;
  error?: string;
  summary?: ResultSummary;
}

export default function UploadResults() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready, save } = useMatch(id);
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;
  if (!allFilled(match)) return <Navigate to={`/m/${match.id}`} replace />;

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0 || !match) return;
    setBusy(true);
    const parsed: ParsedList[] = [];
    const next: Report[] = [];
    for (const f of Array.from(files)) {
      try {
        const p = await parseListPdf(f);
        if (p.kind !== "result") next.push({ fileName: f.name, error: "Dit lijkt geen uitslag. Inschrijf- en startlijsten voeg je toe via het potlood." });
        else if (p.rows.length === 0) next.push({ fileName: f.name, error: "Geen resultaten gevonden in dit bestand." });
        else parsed.push(p);
      } catch (err: any) {
        next.push({ fileName: f.name, error: err?.message || "Kon dit bestand niet lezen." });
      }
    }
    if (parsed.length > 0) {
      const { match: updated, summaries } = applyResults(match, parsed);
      await save(updated);
      for (const s of summaries) next.push({ fileName: s.fileName, summary: s });
    }
    setReports((r) => [...next, ...r]);
    setBusy(false);
  }

  const total = Object.keys(match.predictions).length;
  const done = Object.keys(match.results).filter((k) => k in match.predictions).length;

  return (
    <Shell title="Resultaten uploaden" subtitle={match.name} back={`/m/${match.id}`}>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <p className="text-sm text-muted-foreground">
            Upload de uitslagen als PDF (voorronde of finale). De gezwommen tijden van jullie zwemmers worden eruit gehaald.
            Meerdere bestanden tegelijk kan.
          </p>
          <label className="block">
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:bg-accent/30 transition cursor-pointer">
              {busy ? <Loader2 className="w-8 h-8 mx-auto mb-2 text-primary animate-spin" /> : <FileText className="w-8 h-8 mx-auto mb-2 text-primary" />}
              <p className="font-medium">{busy ? "Bezig met lezen…" : "Kies uitslagen (PDF)"}</p>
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

      {reports.map((r, i) =>
        r.error ? (
          <Alert key={i} variant="destructive">
            <AlertCircle className="w-4 h-4" />
            <AlertTitle className="break-all">{r.fileName}</AlertTitle>
            <AlertDescription>{r.error}</AlertDescription>
          </Alert>
        ) : (
          <Alert key={i} className="border-success/50 bg-success/10">
            <CheckCircle2 className="w-4 h-4 text-success" />
            <AlertTitle className="break-all">{r.fileName}</AlertTitle>
            <AlertDescription className="space-y-2 text-sm">
              <div>Programma {r.summary!.programs.join(", ")}: {r.summary!.matched.length} {r.summary!.matched.length === 1 ? "tijd" : "tijden"} verwerkt.</div>
              <ul className="space-y-0.5">
                {r.summary!.matched.map((m, j) => (
                  <li key={j} className="flex items-start justify-between gap-2">
                    <span className="min-w-0">{m.name} <span className="text-muted-foreground">· {m.label}</span></span>
                    <span className="font-mono shrink-0">{m.t != null ? formatSeconds(m.t) : m.status || "geen tijd"}</span>
                  </li>
                ))}
              </ul>
              {r.summary!.matched.length === 0 && <div className="text-muted-foreground">Geen van jullie zwemmers stond in deze uitslag.</div>}
              {r.summary!.unknown.length > 0 && (
                <div className="text-warning-foreground">Niet gekoppeld (geen passende afstand): {r.summary!.unknown.join(", ")}</div>
              )}
            </AlertDescription>
          </Alert>
        ),
      )}

      <p className="text-sm text-center text-muted-foreground">{done} van {total} gegokte afstanden hebben een uitslag.</p>
      <Button size="lg" className="w-full" onClick={() => nav(`/m/${match.id}/standings`)}>Naar de tussenstand</Button>
      <Button size="lg" variant="outline" className="w-full" onClick={() => nav(`/m/${match.id}`)}>Terug naar het menu</Button>
    </Shell>
  );
}
