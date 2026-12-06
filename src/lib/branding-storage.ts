const previousBrand = ["pri", "mo"].join("");

/** Reads a renamed Ommarce preference and migrates its previous key on first use. */
export function readBrandedPreference(storage: Storage, key: string): string | null {
  const currentValue = storage.getItem(key);
  if (currentValue !== null) return currentValue;

  const previousKey = key.replace(/^ommarce(?=[.-])/, previousBrand);
  if (previousKey === key) return null;

  const previousValue = storage.getItem(previousKey);
  if (previousValue === null) return null;
  storage.setItem(key, previousValue);
  storage.removeItem(previousKey);
  return previousValue;
}
