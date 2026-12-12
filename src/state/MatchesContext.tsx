import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Match } from "@/types";
import { deleteMatch, loadMatches, saveMatch } from "@/lib/storage";

interface Ctx {
  matches: Match[];
  ready: boolean;
  save: (m: Match) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

const MatchesContext = createContext<Ctx | null>(null);

export function MatchesProvider({ children }: { children: ReactNode }) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [ready, setReady] = useState(false);
  const ref = useRef<Match[]>([]);

  useEffect(() => {
    loadMatches().then((m) => {
      ref.current = m;
      setMatches(m);
      setReady(true);
    });
  }, []);

  const save = useCallback(async (m: Match) => {
    const next = ref.current.some((x) => x.id === m.id)
      ? ref.current.map((x) => (x.id === m.id ? m : x))
      : [m, ...ref.current];
    ref.current = next;
    setMatches(next);
    await saveMatch(m);
  }, []);

  const remove = useCallback(async (id: string) => {
    ref.current = ref.current.filter((x) => x.id !== id);
    setMatches(ref.current);
    await deleteMatch(id);
  }, []);

  return <MatchesContext.Provider value={{ matches, ready, save, remove }}>{children}</MatchesContext.Provider>;
}

export function useMatches() {
  const c = useContext(MatchesContext);
  if (!c) throw new Error("MatchesProvider ontbreekt");
  return c;
}

export function useMatch(id: string | undefined) {
  const { matches, ready, save, remove } = useMatches();
  return { match: matches.find((m) => m.id === id), ready, save, remove };
}
