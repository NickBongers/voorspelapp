import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Plus, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMatches } from "@/state/MatchesContext";
import { lockAll } from "@/lib/unlock";
import { pendingSwimmers, playingRoster } from "@/lib/matchData";
import { computeStandings } from "@/lib/scoring";

export default function Home() {
  const nav = useNavigate();
  const { matches, ready } = useMatches();
  useEffect(() => lockAll(), []);

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-2xl space-y-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="text-center space-y-2">
          <div className="flex flex-col items-center gap-1">
            <Waves className="w-9 h-9 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">De Zwemvoorspel App</h1>
          </div>
          <p className="text-muted-foreground">Gok je eigen zwemtijd en kijk wie er het dichtst bij zit.</p>
        </div>

        <Button size="lg" className="w-full" onClick={() => nav("/new")}>
          <Plus className="w-5 h-5 mr-2" /> Nieuwe wedstrijd
        </Button>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Mijn wedstrijden</h2>
          {!ready && <p className="text-muted-foreground text-sm">Laden…</p>}
          {ready && matches.length === 0 && (
            <Card className="p-6 text-center text-muted-foreground">
              Nog geen wedstrijden. Maak je eerste wedstrijd aan om te beginnen.
            </Card>
          )}
          {matches.map((m) => {
            const playing = playingRoster(m).length;
            const filled = playing - pendingSwimmers(m).length;
            const results = computeStandings(m).resultCount;
            return (
              <Card
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => nav(`/m/${m.id}`)}
                onKeyDown={(e) => e.key === "Enter" && nav(`/m/${m.id}`)}
                className="p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-accent/40 transition"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">{m.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {m.stage === "setup"
                      ? "Nog niet klaar ingesteld"
                      : `${filled} van ${playing} zwemmers ingevuld${results ? ` · ${results} uitslagen` : ""}`}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
              </Card>
            );
          })}
        </section>
      </div>
    </div>
  );
}
