// a simple cache kept in memory. it lives as long as the page does, so switching between pages keeps it and a full reload (F5) clears it. that is on purpose: the data is fetched once per visit instead of every time a card mounts.
const store = new Map<string, unknown>();

// get the saved value for a key. returns undefined when nothing is saved yet.
export function getCached<T>(key: string): T | undefined {
	return store.get(key) as T | undefined;
}

// save a value under a key, replacing whatever was there before.
export function setCached<T>(key: string, value: T): void {
	store.set(key, value);
}
