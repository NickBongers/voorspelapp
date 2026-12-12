import { useState } from "react";
import { Match } from "@/types";
import { verifyPassword } from "@/lib/matchData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  match: Match;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSuccess: () => void;
}

export default function PasswordDialog({ match, open, onOpenChange, onSuccess }: Props) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = await verifyPassword(match, pw);
    setBusy(false);
    if (ok) {
      setPw("");
      setError(false);
      onOpenChange(false);
      onSuccess();
    } else setError(true);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setPw(""); setError(false); } onOpenChange(o); }}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Wachtwoord</DialogTitle>
            <DialogDescription>Vul het wachtwoord van “{match.name}” in om aanpassingen te maken.</DialogDescription>
          </DialogHeader>
          <Input
            type="password"
            autoFocus
            autoComplete="off"
            placeholder="Wachtwoord"
            value={pw}
            onChange={(e) => { setPw(e.target.value); setError(false); }}
            aria-invalid={error}
          />
          {error && <p className="text-sm text-destructive">Onjuist wachtwoord.</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuleren</Button>
            <Button type="submit" disabled={!pw || busy}>Bevestigen</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
