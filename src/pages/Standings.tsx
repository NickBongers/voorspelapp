import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Trophy } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import HomePencil from "@/components/HomePencil";
import Shell from "@/components/Shell";
import { useMatch } from "@/state/MatchesContext";
import { allFilled } from "@/lib/matchData";
import { computeStandings } from "@/lib/scoring";
import { eventLabel, formatSeconds } from "@/lib/format";

const f2 = (n: number) => n.toFixed(2).replace(".", ",");

export default function Standings() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready } = useMatch(id);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;
  if (!allFilled(match)) return <Navigate to={`/m/${match.id}`} replace />;

  const st = computeStandings(match);
  const ranked = st.rows.filter((r) => r.score != null);
  const waiting = st.rows.filter((r) => r.score == null);

  return (
    <Shell
      title={st.complete ? "Eindstand" : "Tussenstand"}
      subtitle={match.name}
      back={`/m/${match.id}`}
      actions={<HomePencil match={match} />}
    >
      {st.resultCount === 0 ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-muted-foreground">Er zijn nog geen uitslagen geüpload.</p>
          <Button onClick={() => nav(`/m/${match.id}/results`)}>Resultaten uploaden</Button>
        </Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Score = gemiddeld verschil per 50 meter tussen gok en gezwommen tijd. Laagste score wint.
            {st.complete ? "" : ` Gecorrigeerd naar ${st.maxCount} ${st.maxCount === 1 ? "afstand" : "afstanden"} (het meeste met een uitslag).`}
          </p>
          <Accordion type="multiple" className="space-y-2">
            {ranked.map((r, i) => (
              <AccordionItem key={r.swimmerId} value={r.swimmerId} className="border rounded-lg bg-card px-3">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold shrink-0 ${i === 0 ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                      {i === 0 && st.complete ? <Trophy className="w-4 h-4" /> : i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">{r.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.count} {r.count === 1 ? "afstand" : "afstanden"}
                        {r.factor > 1.0001 && <> · gecorrigeerd ×{f2(r.factor)}</>}
                      </p>
                    </div>
                    <div className="text-right pr-1">
                      <p className="text-lg font-bold font-mono">{f2(r.score!)}</p>
                      <p className="text-[11px] text-muted-foreground -mt-0.5">sec / 50m</p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-1.5 pb-1">
                    {r.details.map((d) => {
                      const ev = match.events[d.eventKey];
                      return (
                        <div key={d.eventKey} className="grid grid-cols-[1fr_auto] gap-x-3 text-sm border-t pt-1.5">
                          <div className="min-w-0">
                            <p className="truncate">{eventLabel(ev)} <Badge variant="outline" className="ml-1">{ev.round}</Badge></p>
                            <p className="text-xs text-muted-foreground font-mono">
                              gok {formatSeconds(d.predicted)} · gezwommen {formatSeconds(d.actual)} · verschil {f2(d.diff)} s
                            </p>
                          </div>
                          <p className="font-mono self-center">{f2(d.diffPer50)}</p>
                        </div>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          {waiting.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Nog geen uitslag: {waiting.map((w) => w.name).join(", ")}.
            </p>
          )}
        </>
      )}
      <Button size="lg" variant="outline" className="w-full" onClick={() => nav(`/m/${match.id}/results`)}>
        Resultaten uploaden
      </Button>
    </Shell>
  );
}
