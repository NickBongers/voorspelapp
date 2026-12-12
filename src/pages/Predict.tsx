import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PredictionForm from "@/components/PredictionForm";
import Shell from "@/components/Shell";
import { useMatch } from "@/state/MatchesContext";
import { eventsOfSwimmer, pairKey, pendingSwimmers, playingRoster, sortedRoster, swimmerName } from "@/lib/matchData";
import { displayToSeconds } from "@/lib/format";

export default function Predict() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready, save } = useMatch(id);
  const [sid, setSid] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});

  const events = useMemo(() => (match && sid ? eventsOfSwimmer(match, sid) : []), [match, sid]);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;

  const playing = playingRoster(match);
  const pending = pendingSwimmers(match);
  const allDone = playing.length > 0 && pending.length === 0;
  const complete = events.length > 0 && events.every((e) => displayToSeconds(values[e.key] ?? "") !== null);

  async function onSave() {
    if (!match || !sid || !complete) return;
    const predictions = { ...match.predictions };
    for (const e of events) predictions[pairKey(sid, e.key)] = displayToSeconds(values[e.key])!;
    await save({ ...match, predictions, locked: [...match.locked, sid] });
    toast.success(`${swimmerName(match, sid)} opgeslagen`);
    setSid("");
    setValues({});
  }

  return (
    <Shell title="Tijden gokken" subtitle={match.name} back={`/m/${match.id}`}>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {playing.length - pending.length} van {playing.length} zwemmers ingevuld
        </p>
        <Select value={sid} onValueChange={(v) => { setSid(v); setValues({}); }}>
          <SelectTrigger aria-label="Kies een zwemmer">
            <SelectValue placeholder="Kies een zwemmer…" />
          </SelectTrigger>
          <SelectContent>
            {sortedRoster(match, playing).map((s) => {
              const locked = match.locked.includes(s);
              return (
                <SelectItem key={s} value={s} disabled={locked} className={locked ? "text-muted-foreground" : undefined}>
                  {swimmerName(match, s)}
                  {locked ? "  ✓ ingevuld" : ""}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      {allDone && !sid && (
        <Alert className="border-success/50 bg-success/10">
          <CheckCircle2 className="w-4 h-4 text-success" />
          <AlertTitle>Alle zwemmers zijn ingevuld</AlertTitle>
          <AlertDescription>Ga door naar het menu van de wedstrijd.</AlertDescription>
        </Alert>
      )}

      {sid && (
        <>
          <PredictionForm
            swimmerId={sid}
            events={events}
            entries={match.entries}
            values={values}
            onChange={(k, v) => setValues((o) => ({ ...o, [k]: v }))}
          />
          <Button size="lg" className="w-full" disabled={!complete} onClick={onSave}>
            Opslaan
          </Button>
          {!complete && <p className="text-xs text-center text-muted-foreground -mt-2">Vul bij alle afstanden een tijd in om op te slaan.</p>}
        </>
      )}

      <Button size="lg" variant={allDone ? "default" : "outline"} className="w-full" onClick={() => nav(`/m/${match.id}`)}>
        Doorgaan
      </Button>
    </Shell>
  );
}
