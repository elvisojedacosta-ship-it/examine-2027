import type {
  DailyTextEntry,
  DecryptedNote,
  EncryptedNoteRecord,
  FavoriteRecord,
  LocalBackupPayload,
  PublicationJson,
  PublicationMeta,
  ReadProgressRecord,
  UserSettings,
} from '../types/dailyText';
import {
  decryptNoteText,
  deriveAesGcmKey,
  encryptNoteText,
  generateKeyMaterial,
  type LocalKeyMaterial,
} from '../utils/crypto';
import { normalizeDailyEntry, sanitizePlainText } from '../utils/sanitize';

const DB_NAME = 'examine_2027_local_db';
const DB_VERSION = 1;

const STORES = {
  DAILY_TEXTS: 'daily_texts',
  PUBLICATION_META: 'publication_meta',
  READ_PROGRESS: 'read_progress',
  FAVORITES: 'favorites',
  NOTES: 'notes',
  SETTINGS: 'settings',
  CRYPTO_META: 'crypto_meta',
} as const;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  id: 'user_settings',
  theme: 'light',
  fontSize: 'md',
  lineSpacing: 'comfortable',
  dropCap: true,
  reminderEnabled: false,
  reminderTime: '07:00',
  wakeModeOption: 'notification_and_fullscreen',
  autoWakeOnAppOpen: true,
  simulatedDate: null,
  lastNotifiedDate: null,
  lastNotifiedAt: null,
  lastFollowupNotifiedDate: null,
  lastWakeShownDate: null,
  scheduleOnboardingDone: false,
  lastWeeklyCelebrationDate: null,
};

let dbPromise: Promise<IDBDatabase> | null = null;
let cachedCryptoKey: CryptoKey | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.DAILY_TEXTS)) {
        db.createObjectStore(STORES.DAILY_TEXTS, { keyPath: 'data' });
      }
      if (!db.objectStoreNames.contains(STORES.PUBLICATION_META)) {
        db.createObjectStore(STORES.PUBLICATION_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.READ_PROGRESS)) {
        db.createObjectStore(STORES.READ_PROGRESS, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORES.FAVORITES)) {
        db.createObjectStore(STORES.FAVORITES, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORES.NOTES)) {
        db.createObjectStore(STORES.NOTES, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.CRYPTO_META)) {
        db.createObjectStore(STORES.CRYPTO_META, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function getOrCreateCryptoKey(): Promise<CryptoKey> {
  if (cachedCryptoKey) return cachedCryptoKey;
  const db = await openDatabase();
  const tx = db.transaction(STORES.CRYPTO_META, 'readwrite');
  const store = tx.objectStore(STORES.CRYPTO_META);
  const existing = await reqToPromise<LocalKeyMaterial | undefined>(
    store.get('device_master_key_material')
  );

  let material = existing;
  if (!material) {
    material = generateKeyMaterial();
    store.put(material);
  }
  await txDone(tx);

  cachedCryptoKey = await deriveAesGcmKey(material);
  return cachedCryptoKey;
}

export async function initializeAndLoadCatalog(): Promise<{
  entries: DailyTextEntry[];
  meta: PublicationMeta;
}> {
  const db = await openDatabase();
  const readTx = db.transaction([STORES.DAILY_TEXTS, STORES.PUBLICATION_META], 'readonly');
  const existingEntries = await reqToPromise<DailyTextEntry[]>(
    readTx.objectStore(STORES.DAILY_TEXTS).getAll()
  );
  const existingMeta = await reqToPromise<PublicationMeta | undefined>(
    readTx.objectStore(STORES.PUBLICATION_META).get('meta')
  );

  if (existingEntries.length === 365 && existingMeta) {
    existingEntries.sort((a, b) => a.data.localeCompare(b.data));
    return { entries: existingEntries, meta: existingMeta };
  }

  // Fetch local bundled JSON file and seed IndexedDB
  const response = await fetch('/assets/aistudio/textos_diarios_2027_d695df1b.json');
  if (!response.ok) {
    throw new Error('Falha ao carregar os textos diários de 2027.');
  }
  const rawJson = (await response.json()) as PublicationJson;

  const entries = rawJson.textos_diarios.map((item, idx) => normalizeDailyEntry(item, idx));
  entries.sort((a, b) => a.data.localeCompare(b.data));

  const meta: PublicationMeta = {
    id: 'meta',
    titulo: sanitizePlainText(rawJson.titulo),
    idioma: sanitizePlainText(rawJson.idioma),
    codigo_publicacao: sanitizePlainText(rawJson.codigo_publicacao),
    texto_do_ano: {
      texto: sanitizePlainText(rawJson.texto_do_ano.texto),
      citacao: sanitizePlainText(rawJson.texto_do_ano.citacao),
    },
    total_dias: entries.length,
    seededAt: new Date().toISOString(),
  };

  const writeTx = db.transaction([STORES.DAILY_TEXTS, STORES.PUBLICATION_META], 'readwrite');
  const textStore = writeTx.objectStore(STORES.DAILY_TEXTS);
  textStore.clear();
  for (const entry of entries) {
    textStore.put(entry);
  }
  writeTx.objectStore(STORES.PUBLICATION_META).put(meta);
  await txDone(writeTx);

  return { entries, meta };
}

export async function getUserSettings(): Promise<UserSettings> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SETTINGS, 'readonly');
  const stored = await reqToPromise<UserSettings | undefined>(
    tx.objectStore(STORES.SETTINGS).get('user_settings')
  );
  return stored ? { ...DEFAULT_USER_SETTINGS, ...stored } : { ...DEFAULT_USER_SETTINGS };
}

export async function saveUserSettings(settings: UserSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SETTINGS, 'readwrite');
  tx.objectStore(STORES.SETTINGS).put(settings);
  await txDone(tx);
}

export async function getReadProgressMap(): Promise<Record<string, ReadProgressRecord>> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.READ_PROGRESS, 'readonly');
  const list = await reqToPromise<ReadProgressRecord[]>(
    tx.objectStore(STORES.READ_PROGRESS).getAll()
  );
  const map: Record<string, ReadProgressRecord> = {};
  for (const item of list) {
    map[item.date] = item;
  }
  return map;
}

export async function setDayReadStatus(
  date: string,
  isRead: boolean,
  viaWakeMode = false
): Promise<ReadProgressRecord | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.READ_PROGRESS, 'readwrite');
  const store = tx.objectStore(STORES.READ_PROGRESS);

  if (isRead) {
    const record: ReadProgressRecord = {
      date,
      readAt: new Date().toISOString(),
      viaWakeMode,
    };
    store.put(record);
    await txDone(tx);
    return record;
  } else {
    store.delete(date);
    await txDone(tx);
    return null;
  }
}

export async function getFavoritesMap(): Promise<Record<string, FavoriteRecord>> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.FAVORITES, 'readonly');
  const list = await reqToPromise<FavoriteRecord[]>(tx.objectStore(STORES.FAVORITES).getAll());
  const map: Record<string, FavoriteRecord> = {};
  for (const item of list) {
    map[item.date] = item;
  }
  return map;
}

export async function setDayFavorite(
  date: string,
  favorite: boolean
): Promise<FavoriteRecord | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.FAVORITES, 'readwrite');
  const store = tx.objectStore(STORES.FAVORITES);

  if (favorite) {
    const record: FavoriteRecord = {
      date,
      createdAt: new Date().toISOString(),
    };
    store.put(record);
    await txDone(tx);
    return record;
  } else {
    store.delete(date);
    await txDone(tx);
    return null;
  }
}

export async function saveEncryptedNote(date: string, plainText: string): Promise<DecryptedNote | null> {
  const sanitized = sanitizePlainText(plainText, 10000);
  const db = await openDatabase();

  if (!sanitized.trim()) {
    const tx = db.transaction(STORES.NOTES, 'readwrite');
    tx.objectStore(STORES.NOTES).delete(date);
    await txDone(tx);
    return null;
  }

  const key = await getOrCreateCryptoKey();
  const { iv, ciphertext } = await encryptNoteText(key, sanitized);
  const updatedAt = new Date().toISOString();

  const record: EncryptedNoteRecord = {
    date,
    iv,
    ciphertext,
    updatedAt,
  };

  const tx = db.transaction(STORES.NOTES, 'readwrite');
  tx.objectStore(STORES.NOTES).put(record);
  await txDone(tx);

  return { date, text: sanitized, updatedAt };
}

export async function getAllDecryptedNotes(): Promise<Record<string, DecryptedNote>> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.NOTES, 'readonly');
  const encryptedList = await reqToPromise<EncryptedNoteRecord[]>(
    tx.objectStore(STORES.NOTES).getAll()
  );
  if (encryptedList.length === 0) return {};

  const key = await getOrCreateCryptoKey();
  const result: Record<string, DecryptedNote> = {};

  for (const item of encryptedList) {
    try {
      const text = await decryptNoteText(key, item.iv, item.ciphertext);
      result[item.date] = {
        date: item.date,
        text,
        updatedAt: item.updatedAt,
      };
    } catch {
      // Skip corrupted note without crashing
    }
  }
  return result;
}

export async function exportLocalBackup(): Promise<LocalBackupPayload> {
  const [settings, readMap, favMap, notesMap] = await Promise.all([
    getUserSettings(),
    getReadProgressMap(),
    getFavoritesMap(),
    getAllDecryptedNotes(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'examine-2027',
    settings,
    readProgress: Object.values(readMap),
    favorites: Object.values(favMap),
    notes: Object.values(notesMap),
  };
}

export async function importLocalBackup(payload: LocalBackupPayload): Promise<void> {
  const db = await openDatabase();
  const key = await getOrCreateCryptoKey();

  const encryptedNotes: EncryptedNoteRecord[] = [];
  for (const note of payload.notes) {
    if (!note.text.trim()) continue;
    const { iv, ciphertext } = await encryptNoteText(key, note.text);
    encryptedNotes.push({
      date: note.date,
      iv,
      ciphertext,
      updatedAt: note.updatedAt,
    });
  }

  const tx = db.transaction(
    [STORES.SETTINGS, STORES.READ_PROGRESS, STORES.FAVORITES, STORES.NOTES],
    'readwrite'
  );

  tx.objectStore(STORES.SETTINGS).put(payload.settings);

  const readStore = tx.objectStore(STORES.READ_PROGRESS);
  readStore.clear();
  for (const r of payload.readProgress) {
    readStore.put(r);
  }

  const favStore = tx.objectStore(STORES.FAVORITES);
  favStore.clear();
  for (const f of payload.favorites) {
    favStore.put(f);
  }

  const noteStore = tx.objectStore(STORES.NOTES);
  noteStore.clear();
  for (const n of encryptedNotes) {
    noteStore.put(n);
  }

  await txDone(tx);
}

export async function wipeAllUserData(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.READ_PROGRESS, STORES.FAVORITES, STORES.NOTES, STORES.SETTINGS, STORES.CRYPTO_META],
    'readwrite'
  );
  tx.objectStore(STORES.READ_PROGRESS).clear();
  tx.objectStore(STORES.FAVORITES).clear();
  tx.objectStore(STORES.NOTES).clear();
  tx.objectStore(STORES.SETTINGS).clear();
  tx.objectStore(STORES.CRYPTO_META).clear();
  await txDone(tx);
  cachedCryptoKey = null;
}
