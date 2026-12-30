// Persistent storage: IndexedDB for large GLB models (carter.glb / map.glb) + localStorage for game auto-save & load slots
const DB_NAME = "CarterDesaLifeDB";
const DB_VERSION = 1;
const STORE_GLB = "glbAssets";
const SAVES_KEY = "carter_desa_life_saves_v1";
const SETTINGS_KEY = "carter_desa_life_settings_v1";

function openDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_GLB)) {
        db.createObjectStore(STORE_GLB);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveGlbAsset(key, fileOrBlob, fileName = "") {
  try {
    const db = await openDb();
    const record = {
      blob: fileOrBlob,
      name: fileName || (key === "carter" ? "carter.glb" : "map.glb"),
      size: fileOrBlob.size || 0,
      savedAt: Date.now(),
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, "readwrite");
      tx.objectStore(STORE_GLB).put(record, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return record;
  } catch (err) {
    console.warn("Gagal menyimpan GLB ke IndexedDB:", err);
    return null;
  }
}

export async function loadGlbAsset(key) {
  try {
    const db = await openDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, "readonly");
      const req = tx.objectStore(STORE_GLB).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function getGlbMeta(key) {
  const rec = await loadGlbAsset(key);
  if (!rec) return null;
  return { name: rec.name, size: rec.size, savedAt: rec.savedAt };
}

export async function deleteGlbAsset(key) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, "readwrite");
      tx.objectStore(STORE_GLB).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export function loadAllSaves() {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSaveSlot(slotId, data) {
  try {
    const all = loadAllSaves();
    all[slotId] = {
      ...data,
      slotId,
      savedAt: Date.now(),
    };
    localStorage.setItem(SAVES_KEY, JSON.stringify(all));
    return all[slotId];
  } catch (err) {
    console.warn("Gagal menyimpan progres:", err);
    return null;
  }
}

export function readSaveSlot(slotId) {
  const all = loadAllSaves();
  return all[slotId] || null;
}

export function deleteSaveSlot(slotId) {
  try {
    const all = loadAllSaves();
    delete all[slotId];
    localStorage.setItem(SAVES_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

export function saveSettings(partial) {
  try {
    const current = loadSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, ...partial }));
  } catch {
    // ignore
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function formatSaveDate(ts) {
  if (!ts) return "-";
  try {
    const d = new Date(ts);
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

export function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
