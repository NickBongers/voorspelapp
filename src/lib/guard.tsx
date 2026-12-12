import { Navigate } from "react-router-dom";
import { Match } from "@/types";
import { isUnlocked } from "@/lib/unlock";

/** Schermen waarmee je de wedstrijd inricht: vrij tijdens het aanmaken, daarna alleen met wachtwoord. */
export function SetupGuard({ match, children }: { match: Match; children: React.ReactNode }) {
  if (match.stage === "active" && !isUnlocked(match.id)) return <Navigate to={`/m/${match.id}`} replace />;
  return <>{children}</>;
}
