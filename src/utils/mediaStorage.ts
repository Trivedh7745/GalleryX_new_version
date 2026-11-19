import type { ImportedMediaItem } from '../types/navigation';

const DB_NAME = 'galleryx_media_db';
const DB_VERSION = 1;
const STORE_MEDIA = 'media_items';
const ALBUMS_STORAGE_KEY = 'galleryx_albums_v1';
const CLEAR_CURRENT_IMAGES_KEY = 'galleryx_cleared_images_20261117_v1';

interface StoredMediaRecord {
  id: string;
  item: Omit<ImportedMediaItem, 'previewUrl'>;
  blob?: Blob;
  inVault?: boolean;
}

const transientBlobRegistry = new Map<string, Blob>();

export function registerTransientMediaBlob(id: string, blob: Blob): void {
  transientBlobRegistry.set(id, blob);
}

export function getTransientMediaBlob(id: string): Blob | undefined {
  return transientBlobRegistry.get(id);
}

export async function loadPersistedMediaBlob(id: string): Promise<Blob | null> {
  const cached = transientBlobRegistry.get(id);
  if (cached) return cached;
  try {
    const db = await openMediaDatabase();
    const record = await new Promise<StoredMediaRecord | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_MEDIA, 'readonly');
        const store = tx.objectStore(STORE_MEDIA);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (record?.blob) {
      transientBlobRegistry.set(id, record.blob);
      return record.blob;
    }
    return null;
  } catch {
    return null;
  }
}

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

function stripPreviewUrl(
  item: ImportedMediaItem
): Omit<ImportedMediaItem, 'previewUrl'> {
  const { previewUrl: _ignored, ...rest } = item;
  return rest;
}

function shouldPurgeCurrentGalleryImages(): boolean {
  try {
    return window.localStorage.getItem(CLEAR_CURRENT_IMAGES_KEY) !== '1';
  } catch {
    return false;
  }
}

function markCurrentGalleryImagesPurged(): void {
  try {
    window.localStorage.setItem(CLEAR_CURRENT_IMAGES_KEY, '1');
  } catch {
    // Ignore storage errors cleanly
  }
}

export async function clearGalleryImages(): Promise<boolean> {
  try {
    const db = await openMediaDatabase();
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    const idsToDelete = records
      .filter((rec) => !rec.inVault && rec.item.category === 'images')
      .map((rec) => rec.id);

    if (idsToDelete.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_MEDIA, 'readwrite');
        const store = tx.objectStore(STORE_MEDIA);
        for (const id of idsToDelete) {
          store.delete(id);
          transientBlobRegistry.delete(id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadPersistedGalleryMedia(): Promise<{
  galleryItems: ImportedMediaItem[];
  vaultItems: ImportedMediaItem[];
}> {
  try {
    const needsPurge = shouldPurgeCurrentGalleryImages();
    if (needsPurge) {
      const cleared = await clearGalleryImages();
      if (cleared) {
        markCurrentGalleryImagesPurged();
      }
    }

    const db = await openMediaDatabase();
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    const galleryItems: ImportedMediaItem[] = [];
    const vaultItems: ImportedMediaItem[] = [];

    for (const rec of records) {
      let previewUrl: string | undefined;
      if (rec.blob) {
        transientBlobRegistry.set(rec.id, rec.blob);
        previewUrl = URL.createObjectURL(rec.blob);
      }

      const hydrated: ImportedMediaItem = {
        ...rec.item,
        previewUrl,
      };

      if (rec.inVault) {
        vaultItems.push(hydrated);
      } else {
        galleryItems.push(hydrated);
      }
    }

    return { galleryItems, vaultItems };
  } catch {
    return { galleryItems: [], vaultItems: [] };
  }
}

export async function persistMediaItem(
  item: ImportedMediaItem,
  options?: { inVault?: boolean; explicitBlob?: Blob }
): Promise<void> {
  try {
    const db = await openMediaDatabase();
    const existingBlob =
      options?.explicitBlob || transientBlobRegistry.get(item.id);

    const record: StoredMediaRecord = {
      id: item.id,
      item: stripPreviewUrl(item),
      blob: existingBlob,
      inVault: Boolean(options?.inVault),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export async function persistMediaItemsBatch(
  items: ImportedMediaItem[],
  inVault = false
): Promise<void> {
  if (items.length === 0) return;
  try {
    const db = await openMediaDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      for (const item of items) {
        const record: StoredMediaRecord = {
          id: item.id,
          item: stripPreviewUrl(item),
          blob: transientBlobRegistry.get(item.id),
          inVault,
        };
        store.put(record);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors cleanly
  }
}

export async function removePersistedMediaItem(id: string): Promise<void> {
  try {
    const db = await openMediaDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors cleanly
  }
}

export function loadPersistedAlbums(defaults: string[]): string[] {
  try {
    const raw = window.localStorage.getItem(ALBUMS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

export function savePersistedAlbums(albums: string[]): void {
  try {
    window.localStorage.setItem(ALBUMS_STORAGE_KEY, JSON.stringify(albums));
  } catch {
    // Ignore storage errors
  }
}
