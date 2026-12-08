import { CollectionKey, DatabaseSchema } from '../types';
import { createSeedData } from './seed';

const STORAGE_KEY = 'gigkampus_db_v2';

let memoryCache: DatabaseSchema | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function subscribeDatabase(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initDatabase(): DatabaseSchema {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && parsed.settings) {
        const seedTemplate = createSeedData();
        let migrated = false;
        const usersWithEmail = parsed.users.map((u) => {
          if (!u.email) {
            const match = seedTemplate.users.find((su) => su.id === u.id);
            if (match) {
              migrated = true;
              return { ...u, email: match.email, kataSandi: match.kataSandi };
            }
          }
          return u;
        });
        memoryCache = migrated ? { ...parsed, users: usersWithEmail } : parsed;
        if (migrated) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCache));
        }
        return memoryCache;
      }
    }
  } catch {
    // Fallback to seed if storage is corrupted
  }
  const seeded = createSeedData();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: DatabaseSchema): void {
  memoryCache = db;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Gagal menyimpan ke localStorage:', err);
  }
  notifyListeners();
}

export function getDatabase(): DatabaseSchema {
  return initDatabase();
}

export function getCollection<K extends CollectionKey>(key: K): DatabaseSchema[K] {
  const db = getDatabase();
  return db[key];
}

export function setCollection<K extends CollectionKey>(key: K, value: DatabaseSchema[K]): void {
  const db = getDatabase();
  saveDatabase({
    ...db,
    [key]: value,
  });
}

export function updateCollection<K extends CollectionKey>(
  key: K,
  updater: (current: DatabaseSchema[K]) => DatabaseSchema[K]
): DatabaseSchema[K] {
  const db = getDatabase();
  const nextValue = updater(db[key]);
  saveDatabase({
    ...db,
    [key]: nextValue,
  });
  return nextValue;
}

export function resetDemoData(): DatabaseSchema {
  const seeded = createSeedData();
  saveDatabase(seeded);
  return seeded;
}
