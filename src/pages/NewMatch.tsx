import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Shell from "@/components/Shell";
import { useMatches } from "@/state/MatchesContext";
import { createMatch } from "@/lib/matchData";
import { unlock } from "@/lib/unlock";

export default function NewMatch() {
  const nav = useNavigate();
  const { save } = useMatches();
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [club, setClub] = useState("SBC2000");
  const [busy, setBusy] = useState(false);

  const mismatch = pw2 !== "" && pw !== pw2;
  const valid = name.trim().length > 0 && pw.length >= 4 && pw === pw2 && club.trim().length > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    const m = await createMatch(name, pw, club);
    await save(m);
    unlock(m.id);
    nav(`/m/${m.id}/upload`, { replace: true });
  }

  return (
    <Shell title="Nieuwe wedstrijd" back="/">
      <form onSubmit={submit}>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-1.5">
              <Label htmlFor="name">Naam van de wedstrijd</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="bijv. Swimmeet Maastricht 2026" autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw">Wachtwoord</Label>
              <Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              <p className="text-xs text-muted-foreground">
                Nodig om later tijden, uitslagen of zwemmers aan te passen (minimaal 4 tekens). Er is geen manier om het terug te vinden.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw2">Wachtwoord herhalen</Label>
              <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" aria-invalid={mismatch} />
              {mismatch && <p className="text-xs text-destructive">De wachtwoorden zijn niet gelijk.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="club">Eigen vereniging</Label>
              <Input id="club" value={club} onChange={(e) => setClub(e.target.value)} autoComplete="off" />
              <p className="text-xs text-muted-foreground">Uit lijsten met meerdere verenigingen worden alleen deze zwemmers geselecteerd.</p>
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={!valid || busy}>Doorgaan</Button>
          </CardContent>
        </Card>
      </form>
    </Shell>
  );
}
