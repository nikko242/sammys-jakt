import { newId, type Hunt } from './model';

const HUNTS_KEY = 'sammy.hunts.v1';

export function loadHunts(): Hunt[] {
  try {
    return JSON.parse(localStorage.getItem(HUNTS_KEY) ?? '[]') as Hunt[];
  } catch {
    return [];
  }
}

export function saveHunt(hunt: Hunt): void {
  const all = loadHunts().filter((h) => h.id !== hunt.id);
  all.unshift(hunt);
  localStorage.setItem(HUNTS_KEY, JSON.stringify(all));
}

export async function deleteHunt(id: string): Promise<void> {
  const all = loadHunts();
  const hunt = all.find((h) => h.id === id);
  localStorage.setItem(HUNTS_KEY, JSON.stringify(all.filter((h) => h.id !== id)));
  if (hunt?.treasure.hintPhotoId) await deletePhoto(hunt.treasure.hintPhotoId);
}

// Foton i IndexedDB (för stora för localStorage).

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('sammys-jakt', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction('photos', mode).objectStore('photos'));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putPhoto(blob: Blob): Promise<string> {
  const id = newId();
  await withStore('readwrite', (s) => s.put(blob, id));
  return id;
}

export function getPhoto(id: string): Promise<Blob | undefined> {
  return withStore<Blob | undefined>('readonly', (s) => s.get(id));
}

export async function deletePhoto(id: string): Promise<void> {
  await withStore('readwrite', (s) => s.delete(id));
}

/** Skala ned ett kamerafoto till rimlig storlek innan det sparas. */
export async function shrinkImage(file: Blob, maxSide = 1280): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Kunde inte spara bilden.'))), 'image/jpeg', 0.8),
  );
}
