/** Rooms this browser added, with the secret that lets it remove them. */
const KEY = "tacet:mine";

export function getMine(): Record<string, string> {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function addMine(id: string, token: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getMine(), [id]: token }));
  } catch {
    /* storage unavailable */
  }
}

export function dropMine(id: string) {
  try {
    const m = getMine();
    delete m[id];
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* storage unavailable */
  }
}

/** True the first time a room is heard on a given day from this browser. */
export function firstListenToday(id: string): boolean {
  try {
    const key = `tacet:heard:${new Date().toISOString().slice(0, 10)}`;
    const seen = new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]"));
    if (seen.has(id)) return false;
    seen.add(id);
    localStorage.setItem(key, JSON.stringify([...seen]));
    return true;
  } catch {
    return false;
  }
}
