import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PredictionForm from "@/components/PredictionForm";
import Shell from "@/components/Shell";
import { useMatch } from "@/state/MatchesContext";
import { isUnlocked } from "@/lib/unlock";
import { eventsOfSwimmer, pairKey, playingRoster, sortedRoster, swimmerName } from "@/lib/matchData";
import { displayToSeconds, eventLabel, formatSeconds, secondsToDisplay } from "@/lib/format";

export default function Edit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready, save, remove } = useMatch(id);

  const [predSid, setPredSid] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [resSid, setResSid] = useState("");
  const [confirm, setConfirm] = useState<"results" | "match" | null>(null);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;
  if (!isUnlocked(match.id)) return <Navigate to={`/m/${match.id}`} replace />;

  const roster = sortedRoster(match, playingRoster(match));
  const lockedRoster = roster.filter((s) => match.locked.includes(s));
  const predEvents = predSid ? eventsOfSwimmer(match, predSid) : [];
  const predValid = predEvents.length > 0 && predEvents.every((e) => displayToSeconds(values[e.key] ?? "") !== null);
  const resEvents = resSid ? eventsOfSwimmer(match, resSid) : [];
  const resultCount = Object.keys(match.results).length;

  function pickPred(s: string) {
    if (!match) return;
    setPredSid(s);
    const v: Record<string, string> = {};
    for (const e of eventsOfSwimmer(match, s)) v[e.key] = secondsToDisplay(match.predictions[pairKey(s, e.key)]);
    setValues(v);
  }

  async function savePred() {
    if (!match || !predSid || !predValid) return;
    const predictions = { ...match.predictions };
    for (const e of predEvents) predictions[pairKey(predSid, e.key)] = displayToSeconds(values[e.key])!;
    await save({ ...match, predictions });
    toast.success(`Tijden van ${swimmerName(match, predSid)} aangepast`);
  }

  async function deleteResult(key: string) {
    if (!match) return;
    const results = { ...match.results };
    delete results[key];
    await save({ ...match, results });
  }

  async function markNoTime(key: string) {
    if (!match) return;
    await save({ ...match, results: { ...match.results, [key]: { t: null, note: "handmatig" } } });
  }

  return (
    <Shell title="Aanpassen" subtitle={match.name} back={`/m/${match.id}`}>
      <Accordion type="single" collapsible className="space-y-2">
        <AccordionItem value="pred" className="border rounded-lg bg-card px-3">
          <AccordionTrigger className="hover:no-underline">Gegokte tijden aanpassen</AccordionTrigger>
          <AccordionContent className="space-y-3">
            {lockedRoster.length === 0 ? (
              <p className="text-sm text-muted-foreground">Er zijn nog geen opgeslagen gokken.</p>
            ) : (
              <>
                <Select value={predSid} onValueChange={pickPred}>
                  <SelectTrigger aria-label="Kies een zwemmer"><SelectValue placeholder="Kies een zwemmer…" /></SelectTrigger>
                  <SelectContent>
                    {lockedRoster.map((s) => <SelectItem key={s} value={s}>{swimmerName(match, s)}</SelectItem>)}
                  </SelectContent>
                </Select>
                {predSid && (
                  <>
                    <PredictionForm
                      swimmerId={predSid}
                      events={predEvents}
                      entries={match.entries}
                      values={values}
                      onChange={(k, v) => setValues((o) => ({ ...o, [k]: v }))}
                    />
                    <Button className="w-full" disabled={!predValid} onClick={savePred}>Opslaan</Button>
                  </>
                )}
              </>
            )}
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="res" className="border rounded-lg bg-card px-3">
          <AccordionTrigger className="hover:no-underline">Uitslagen beheren ({resultCount})</AccordionTrigger>
          <AccordionContent className="space-y-3">
            <Select value={resSid} onValueChange={setResSid}>
              <SelectTrigger aria-label="Kies een zwemmer"><SelectValue placeholder="Kies een zwemmer…" /></SelectTrigger>
              <SelectContent>
                {roster.map((s) => <SelectItem key={s} value={s}>{swimmerName(match, s)}</SelectItem>)}
              </SelectContent>
            </Select>
            {resSid && resEvents.map((ev) => {
              const k = pairKey(resSid, ev.key);
              const r = match.results[k];
              return (
                <Card key={ev.key} className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{eventLabel(ev)} <Badge variant="outline" className="ml-1">{ev.round}</Badge></p>
                    <p className="text-xs text-muted-foreground font-mono">
                      gok {formatSeconds(match.predictions[k])} · {r ? (r.t != null ? `uitslag ${formatSeconds(r.t)}` : `geen tijd${r.note ? ` (${r.note})` : ""}`) : "nog geen uitslag"}
                    </p>
                  </div>
                  {r ? (
                    <Button variant="ghost" size="icon" aria-label="Uitslag verwijderen" onClick={() => deleteResult(k)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => markNoTime(k)}>Geen tijd</Button>
                  )}
                </Card>
              );
            })}
            <p className="text-xs text-muted-foreground">
              ‘Geen tijd’ gebruik je als een zwemmer niet gestart of gediskwalificeerd is. Die afstand telt dan niet mee.
            </p>
            <Button variant="outline" className="w-full text-destructive" disabled={resultCount === 0} onClick={() => setConfirm("results")}>
              Alle uitslagen verwijderen
            </Button>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="sw" className="border rounded-lg bg-card px-3">
          <AccordionTrigger className="hover:no-underline">Zwemmers toevoegen of verwijderen</AccordionTrigger>
          <AccordionContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Een nieuwe zwemmer moet daarna nog zijn tijden gokken via ‘Verder met invullen’ in het menu.
            </p>
            <Button className="w-full" onClick={() => nav(`/m/${match.id}/swimmers`)}>Naar zwemmers</Button>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="lists" className="border rounded-lg bg-card px-3">
          <AccordionTrigger className="hover:no-underline">Inschrijf-/startlijsten toevoegen</AccordionTrigger>
          <AccordionContent className="space-y-2">
            <Button className="w-full" onClick={() => nav(`/m/${match.id}/upload`)}>Naar lijsten uploaden</Button>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="del" className="border rounded-lg bg-card px-3">
          <AccordionTrigger className="hover:no-underline text-destructive">Wedstrijd verwijderen</AccordionTrigger>
          <AccordionContent>
            <Button variant="destructive" className="w-full" onClick={() => setConfirm("match")}>Verwijder “{match.name}”</Button>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "match" ? "Wedstrijd verwijderen?" : "Alle uitslagen verwijderen?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "match"
                ? "De wedstrijd met alle gokken en uitslagen wordt van dit toestel gewist. Dit kan niet ongedaan worden gemaakt."
                : "Alle geüploade uitslagen van deze wedstrijd worden gewist. De gegokte tijden blijven bestaan."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (confirm === "match") {
                  await remove(match.id);
                  nav("/", { replace: true });
                } else {
                  await save({ ...match, results: {} });
                  toast.success("Uitslagen verwijderd");
                }
                setConfirm(null);
              }}
            >
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
