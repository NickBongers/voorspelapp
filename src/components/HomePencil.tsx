import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import PasswordDialog from "@/components/PasswordDialog";
import { Match } from "@/types";
import { unlock } from "@/lib/unlock";

/** Home-knop en potlood (aanpassen, achter het wachtwoord). */
export default function HomePencil({ match }: { match: Match }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Home" onClick={() => nav("/")}>
        <Home className="w-5 h-5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Aanpassen" onClick={() => setOpen(true)}>
        <Pencil className="w-5 h-5" />
      </Button>
      <PasswordDialog
        match={match}
        open={open}
        onOpenChange={setOpen}
        onSuccess={() => {
          unlock(match.id);
          nav(`/m/${match.id}/edit`);
        }}
      />
    </>
  );
}
