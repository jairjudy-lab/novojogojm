import type {DrumRecording} from '../types/domain';

const DB_NAME = 'jm-drums-challenge-local';
const DB_VERSION = 1;
const STORE_RECORDINGS = 'recordings';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDINGS)) {
        db.createObjectStore(STORE_RECORDINGS, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Erro ao abrir IndexedDB'));
  });
}

export async function saveRecordingLocal(rec: DrumRecording): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDINGS, 'readwrite');
      tx.objectStore(STORE_RECORDINGS).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB fails
    try {
      const list = await listRecordingsLocal();
      const updated = [rec, ...list.filter((r) => r.id !== rec.id)].slice(0, 15);
      localStorage.setItem('jm_drums_recordings_fallback', JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
}

export async function listRecordingsLocal(): Promise<DrumRecording[]> {
  try {
    const db = await openDb();
    return await new Promise<DrumRecording[]>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDINGS, 'readonly');
      const req = tx.objectStore(STORE_RECORDINGS).getAll();
      req.onsuccess = () => {
        const items = (req.result as DrumRecording[]) || [];
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('jm_drums_recordings_fallback');
      return raw ? (JSON.parse(raw) as DrumRecording[]) : [];
    } catch {
      return [];
    }
  }
}

export async function deleteRecordingLocal(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDINGS, 'readwrite');
      tx.objectStore(STORE_RECORDINGS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('jm_drums_recordings_fallback');
      if (raw) {
        const items = JSON.parse(raw) as DrumRecording[];
        localStorage.setItem('jm_drums_recordings_fallback', JSON.stringify(items.filter((i) => i.id !== id)));
      }
    } catch {
      // ignore
    }
  }
}
