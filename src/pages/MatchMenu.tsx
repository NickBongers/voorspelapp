import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BarChart3, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import HomePencil from "@/components/HomePencil";
import Shell from "@/components/Shell";
import { useMatch } from "@/state/MatchesContext";
import { lockAll } from "@/lib/unlock";
import { allFilled, pendingSwimmers, playingRoster } from "@/lib/matchData";
import { computeStandings } from "@/lib/scoring";

export default function MatchMenu() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready } = useMatch(id);
  useEffect(() => lockAll(), []);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;

  const playing = playingRoster(match).length;
  const pending = pendingSwimmers(match).length;
  const st = computeStandings(match);

  return (
    <Shell title={match.name} subtitle={`${playing} zwemmers`} actions={<HomePencil match={match} />}>
      {match.stage === "setup" ? (
        <Card className="p-5 space-y-3">
          <p className="font-medium">Deze wedstrijd is nog niet klaar ingesteld.</p>
          <Button size="lg" className="w-full" onClick={() => nav(`/m/${match.id}/upload`)}>Verder met instellen</Button>
        </Card>
      ) : !allFilled(match) ? (
        <Card className="p-5 space-y-3">
          <p className="font-medium">
            {pending === 1 ? "Nog 1 zwemmer moet" : `Nog ${pending} zwemmers moeten`} hun tijden gokken.
          </p>
          <p className="text-sm text-muted-foreground">{playing - pending} van {playing} zwemmers ingevuld.</p>
          <Button size="lg" className="w-full" onClick={() => nav(`/m/${match.id}/predict`)}>Verder met invullen</Button>
        </Card>
      ) : (
        <div className="space-y-3">
          <Alert className="border-success/50 bg-success/10">
            <AlertTitle>Alle zwemmers hebben gegokt</AlertTitle>
            <AlertDescription>
              {st.resultCount === 0 ? "Upload de uitslagen zodra ze er zijn." : `${st.resultCount} uitslagen verwerkt.`}
            </AlertDescription>
          </Alert>
          <Button size="lg" className="w-full h-16 text-lg" onClick={() => nav(`/m/${match.id}/results`)}>
            <Upload className="w-5 h-5 mr-2" /> Resultaten uploaden
          </Button>
          <Button size="lg" variant="secondary" className="w-full h-16 text-lg" onClick={() => nav(`/m/${match.id}/standings`)}>
            <BarChart3 className="w-5 h-5 mr-2" /> Tussenstand
          </Button>
        </div>
      )}
    </Shell>
  );
}
