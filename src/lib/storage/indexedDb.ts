import { Groove } from "../types/music";
import { MidiMapProfile } from "../types/midi";
import { SongArrangement } from "../types/arranger";

const DB_NAME = "groovelab-ai-db";
const DB_VERSION = 1;

export interface GrooveCollection {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface StudioBackupPayload {
  version: number;
  exportedAt: string;
  grooves: Groove[];
  collections: GrooveCollection[];
  arrangements: SongArrangement[];
  customMidiMaps: MidiMapProfile[];
}

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }

    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("grooves")) {
        db.createObjectStore("grooves", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("collections")) {
        db.createObjectStore("collections", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("arrangements")) {
        db.createObjectStore("arrangements", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("midiMaps")) {
        db.createObjectStore("midiMaps", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const studioDb = {
  async listGrooves(): Promise<Groove[]> {
    const items = await getAllFromStore<Groove>("grooves");
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async saveGroove(groove: Groove): Promise<void> {
    await putInStore("grooves", { ...groove, updatedAt: new Date().toISOString() });
  },
  async deleteGroove(id: string): Promise<void> {
    await deleteFromStore("grooves", id);
  },

  async listCollections(): Promise<GrooveCollection[]> {
    return getAllFromStore<GrooveCollection>("collections");
  },
  async saveCollection(col: GrooveCollection): Promise<void> {
    await putInStore("collections", col);
  },
  async deleteCollection(id: string): Promise<void> {
    await deleteFromStore("collections", id);
  },

  async listArrangements(): Promise<SongArrangement[]> {
    const items = await getAllFromStore<SongArrangement>("arrangements");
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async saveArrangement(arr: SongArrangement): Promise<void> {
    await putInStore("arrangements", { ...arr, updatedAt: new Date().toISOString() });
  },
  async deleteArrangement(id: string): Promise<void> {
    await deleteFromStore("arrangements", id);
  },

  async listCustomMidiMaps(): Promise<MidiMapProfile[]> {
    return getAllFromStore<MidiMapProfile>("midiMaps");
  },
  async saveMidiMap(profile: MidiMapProfile): Promise<void> {
    await putInStore("midiMaps", profile);
  },
  async deleteMidiMap(id: string): Promise<void> {
    await deleteFromStore("midiMaps", id);
  },

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    if (!isIndexedDbAvailable()) return fallback;
    try {
      const db = await openDatabase();
      return await new Promise((resolve) => {
        const tx = db.transaction("settings", "readonly");
        const req = tx.objectStore("settings").get(key);
        req.onsuccess = () =>
          resolve(req.result ? (req.result.value as T) : fallback);
        req.onerror = () => resolve(fallback);
      });
    } catch {
      return fallback;
    }
  },
  async setSetting<T>(key: string, value: T): Promise<void> {
    await putInStore("settings", { key, value });
  },

  async exportProjectBackup(): Promise<StudioBackupPayload> {
    const [grooves, collections, arrangements, customMidiMaps] = await Promise.all([
      this.listGrooves(),
      this.listCollections(),
      this.listArrangements(),
      this.listCustomMidiMaps(),
    ]);
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      grooves,
      collections,
      arrangements,
      customMidiMaps,
    };
  },

  async importProjectBackup(payload: StudioBackupPayload): Promise<{
    groovesImported: number;
    collectionsImported: number;
    arrangementsImported: number;
    mapsImported: number;
  }> {
    let groovesImported = 0;
    let collectionsImported = 0;
    let arrangementsImported = 0;
    let mapsImported = 0;

    for (const g of payload.grooves ?? []) {
      await this.saveGroove(g);
      groovesImported++;
    }
    for (const c of payload.collections ?? []) {
      await this.saveCollection(c);
      collectionsImported++;
    }
    for (const a of payload.arrangements ?? []) {
      await this.saveArrangement(a);
      arrangementsImported++;
    }
    for (const m of payload.customMidiMaps ?? []) {
      await this.saveMidiMap(m);
      mapsImported++;
    }

    return {
      groovesImported,
      collectionsImported,
      arrangementsImported,
      mapsImported,
    };
  },
};
