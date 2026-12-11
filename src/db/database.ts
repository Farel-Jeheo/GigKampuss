import { CollectionKey, DatabaseSchema } from '../types';
import { createSeedData } from './seed';

const STORAGE_KEY = 'gigkampus_db_v5';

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
        const existingUserIds = new Set(usersWithEmail.map((u) => u.id));
        const missingSeedUsers = seedTemplate.users.filter((su) => !existingUserIds.has(su.id));
        if (missingSeedUsers.length > 0) {
          migrated = true;
        }
        const mergedUsers = [...usersWithEmail, ...missingSeedUsers];

        const profilesWithCampus = (parsed.freelancerProfiles || []).map((fp) => {
          if (!fp.kampus) {
            const match = seedTemplate.freelancerProfiles.find((sfp) => sfp.userId === fp.userId);
            if (match) {
              migrated = true;
              return {
                ...fp,
                kampus: match.kampus,
                jurusan: match.jurusan,
                semester: match.semester,
                nim: match.nim,
                tentangSaya: match.tentangSaya,
                alatDikuasai: match.alatDikuasai,
                waktuPengerjaan: match.waktuPengerjaan,
                tautanSosmed: match.tautanSosmed,
              };
            }
          }
          return fp;
        });
        const existingProfileIds = new Set(profilesWithCampus.map((fp) => fp.userId));
        const missingSeedProfiles = seedTemplate.freelancerProfiles.filter(
          (sfp) => !existingProfileIds.has(sfp.userId)
        );
        if (missingSeedProfiles.length > 0) {
          migrated = true;
        }
        const mergedProfiles = [...profilesWithCampus, ...missingSeedProfiles];

        const existingJobIds = new Set((parsed.jobs || []).map((j) => j.id));
        const missingSeedJobs = seedTemplate.jobs.filter((sj) => !existingJobIds.has(sj.id));
        if (missingSeedJobs.length > 0) {
          migrated = true;
        }
        const mergedJobs = [...(parsed.jobs || []), ...missingSeedJobs];

        const existingNotifIds = new Set((parsed.notifications || []).map((n) => n.id));
        const missingSeedNotifs = seedTemplate.notifications.filter(
          (sn) => !existingNotifIds.has(sn.id)
        );
        if (missingSeedNotifs.length > 0) {
          migrated = true;
        }
        const mergedNotifications = [...(parsed.notifications || []), ...missingSeedNotifs];

        memoryCache = migrated
          ? {
              ...parsed,
              users: mergedUsers,
              freelancerProfiles: mergedProfiles,
              jobs: mergedJobs,
              notifications: mergedNotifications,
            }
          : parsed;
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
