/** Wachtwoord is ingevuld voor deze wedstrijd; vervalt zodra je terug naar menu of home gaat. */
const unlocked = new Set<string>();
export const unlock = (id: string) => unlocked.add(id);
export const isUnlocked = (id: string) => unlocked.has(id);
export const lockAll = () => unlocked.clear();
