const DB_NAME = 'safar-mein-suffer-album';
const STORE_NAME = 'postcards';
const MAX_POSTCARDS = 30;

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Save a captured 3D postcard image into local IndexedDB (falls back gracefully).
 * @param {{ destination: string, role: string, caption: string, imageUrl: string }} entry
 * @returns {Promise<boolean>}
 */
export async function savePostcard(entry) {
  try {
    const db = await openDb();
    const record = {
      id: `pc-${Date.now()}-${Math.floor(performance.now())}`,
      destination: entry.destination,
      role: entry.role,
      caption: entry.caption,
      imageUrl: entry.imageUrl,
      createdAt: Date.now(),
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });

    const all = await listPostcards();
    if (all.length > MAX_POSTCARDS) {
      const oldest = all.slice(MAX_POSTCARDS);
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of oldest) {
        store.delete(item.id);
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Load saved postcards ordered newest first.
 * @returns {Promise<Array<{ id: string, destination: string, role: string, caption: string, imageUrl: string, createdAt: number }>>}
 */
export async function listPostcards() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/**
 * Delete all saved postcards from the local Trip Album.
 */
export async function clearPostcards() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors in private browsing.
  }
}
