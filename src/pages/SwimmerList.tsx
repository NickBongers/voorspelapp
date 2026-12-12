import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check, ChevronsUpDown, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Shell from "@/components/Shell";
import { SetupGuard } from "@/lib/guard";
import { useMatch } from "@/state/MatchesContext";
import { addSwimmer, eventsOfSwimmer, playingRoster, removeSwimmer, sortedRoster } from "@/lib/matchData";

export default function SwimmerList() {
  const { id } = useParams();
  const nav = useNavigate();
  const { match, ready, save } = useMatch(id);
  const [open, setOpen] = useState(false);

  if (!ready) return null;
  if (!match) return <Shell title="Niet gevonden" back="/"><p>Deze wedstrijd bestaat niet meer.</p></Shell>;

  const roster = sortedRoster(match);
  const candidates = Object.values(match.swimmers)
    .filter((s) => !match.roster.includes(s.id))
    .sort((a, b) => a.name.localeCompare(b.name, "nl"));
  const active = match.stage === "active";

  async function finish() {
    if (!match) return;
    if (!active) {
      await save({ ...match, stage: "active" });
      nav(`/m/${match.id}/predict`);
    } else nav(`/m/${match.id}/edit`);
  }

  return (
    <SetupGuard match={match}>
      <Shell title="Zwemmers" subtitle={`${match.name} · ${playingRoster(match).length} deelnemers`} back={`/m/${match.id}/upload`}>
        <div className="space-y-2">
          {roster.length === 0 && <Card className="p-4 text-sm text-muted-foreground">Geen zwemmers geselecteerd. Voeg hieronder zwemmers toe.</Card>}
          {roster.map((sid) => {
            const n = eventsOfSwimmer(match, sid).length;
            return (
              <Card key={sid} className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">{match.swimmers[sid]?.name ?? sid}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {match.swimmers[sid]?.club} · {n === 0 ? "geen afstanden gevonden" : `${n} ${n === 1 ? "afstand" : "afstanden"}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Verwijder ${match.swimmers[sid]?.name ?? sid}`}
                  onClick={() => save(removeSwimmer(match, sid))}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </Card>
            );
          })}
        </div>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-full justify-between" disabled={candidates.length === 0}>
              <span className="flex items-center"><UserPlus className="w-4 h-4 mr-2" /> Zwemmer van een andere vereniging toevoegen</span>
              <ChevronsUpDown className="w-4 h-4 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)]" align="start">
            <Command>
              <CommandInput placeholder="Zoek op naam of vereniging…" />
              <CommandList>
                <CommandEmpty>Niemand gevonden.</CommandEmpty>
                <CommandGroup>
                  {candidates.map((s) => (
                    <CommandItem
                      key={s.id}
                      value={`${s.name} ${s.club} ${s.id}`}
                      onSelect={async () => {
                        await save(addSwimmer(match, s.id));
                        setOpen(false);
                      }}
                    >
                      <Check className="w-4 h-4 mr-2 opacity-0" />
                      <span className="truncate">{s.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground truncate">{s.club}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        <Button size="lg" className="w-full" disabled={playingRoster(match).length === 0} onClick={finish}>
          {active ? "Klaar" : "Doorgaan"}
        </Button>
      </Shell>
    </SetupGuard>
  );
}
