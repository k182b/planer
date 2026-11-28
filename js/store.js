// Mały moduł do obsługi IndexedDB (lokalnej bazy danych w przeglądarce).
// Nie zawiera logiki aplikacji — tylko odczyt i zapis rekordów.

const DB_NAME = 'planer-koszyki';
const DB_VERSION = 1;

export const STORES = ['baskets', 'items', 'plan', 'meta'];

let dbPromise = null;

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('baskets')) {
        db.createObjectStore('baskets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('items')) {
        const items = db.createObjectStore('items', { keyPath: 'id' });
        items.createIndex('basketId', 'basketId');
      }
      if (!db.objectStoreNames.contains('plan')) {
        const plan = db.createObjectStore('plan', { keyPath: 'id' });
        plan.createIndex('date', 'date');
        plan.createIndex('itemId', 'itemId');
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // Gdy inna karta chce zmienić lub usunąć bazę, zwalniamy połączenie (zamiast ją blokować).
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Baza danych jest zablokowana przez inną kartę.'));
  });
  return dbPromise;
}

/** Prośba do przeglądarki, żeby nie kasowała danych przy braku miejsca. */
export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (!already) await navigator.storage.persist();
    }
  } catch {
    // Brak wsparcia (np. stara przeglądarka) — nic nie robimy.
  }
}

export async function getAll(storeName) {
  const db = await openDB();
  return promisify(db.transaction(storeName).objectStore(storeName).getAll());
}

export async function get(storeName, key) {
  const db = await openDB();
  return promisify(db.transaction(storeName).objectStore(storeName).get(key));
}

export async function getAllByIndex(storeName, indexName, value) {
  const db = await openDB();
  const index = db.transaction(storeName).objectStore(storeName).index(indexName);
  return promisify(index.getAll(value));
}

export async function put(storeName, value) {
  return putMany(storeName, [value]);
}

export async function putMany(storeName, values) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const v of values) store.put(v);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function remove(storeName, key) {
  return removeMany(storeName, [key]);
}

export async function removeMany(storeName, keys) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const k of keys) store.delete(k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Kilka zmian w wielu magazynach naraz (wszystko albo nic).
 * ops: [{ store, put: rekord } | { store, delete: klucz }]
 */
export async function batch(ops) {
  const db = await openDB();
  const names = [...new Set(ops.map((o) => o.store))];
  if (names.length === 0) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, 'readwrite');
    for (const op of ops) {
      const store = tx.objectStore(op.store);
      if ('put' in op) store.put(op.put);
      else store.delete(op.delete);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Czyści wszystkie magazyny (używane przy imporcie kopii zapasowej). */
export async function clearAll() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    for (const name of STORES) tx.objectStore(name).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
