import { Preferences } from "@capacitor/preferences";
import { Match } from "@/types";

/**
 * Wedstrijden worden op het toestel bewaard (Android: SharedPreferences via Capacitor,
 * in de browser: localStorage). Eén sleutel per wedstrijd plus een index.
 */
const INDEX = "zv:index";
const key = (id: string) => `zv:match:${id}`;

async function readIndex(): Promise<string[]> {
  try {
    const { value } = await Preferences.get({ key: INDEX });
    const arr = value ? JSON.parse(value) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export async function loadMatches(): Promise<Match[]> {
  const ids = await readIndex();
  const out: Match[] = [];
  for (const id of ids) {
    try {
      const { value } = await Preferences.get({ key: key(id) });
      if (value) out.push(JSON.parse(value) as Match);
    } catch {
      /* beschadigde wedstrijd overslaan */
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveMatch(m: Match): Promise<void> {
  await Preferences.set({ key: key(m.id), value: JSON.stringify(m) });
  const ids = await readIndex();
  if (!ids.includes(m.id)) await Preferences.set({ key: INDEX, value: JSON.stringify([...ids, m.id]) });
}

export async function deleteMatch(id: string): Promise<void> {
  await Preferences.remove({ key: key(id) });
  const ids = await readIndex();
  await Preferences.set({ key: INDEX, value: JSON.stringify(ids.filter((x) => x !== id)) });
}
