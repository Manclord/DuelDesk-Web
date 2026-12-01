// Scelta della cartella Yu-Gi-Oh_TCG e memoria della cartella fra un'apertura e l'altra.

import { SorgenteCartella, SorgenteElenco } from './archivio.js';

/**
 * Cosa sa fare il browser:
 * - "cartella": showDirectoryPicker (Chrome, Edge da computer), cartella ricordata;
 * - "elenco": <input webkitdirectory> su un computer (Firefox, Safari), cartella da scegliere ogni volta;
 * - null: telefono o tablet, non supportati.
 * I browser dei telefoni dichiarano webkitdirectory ma non lo usano davvero: per questo, senza
 * showDirectoryPicker, serve anche un puntatore preciso (mouse o trackpad).
 */
export function metodoDisponibile() {
  if ('showDirectoryPicker' in window) return 'cartella';
  const input = document.createElement('input');
  const puntatorePreciso = matchMedia('(any-pointer: fine)').matches && matchMedia('(any-hover: hover)').matches;
  if ('webkitdirectory' in input && puntatorePreciso) return 'elenco';
  return null;
}

// --- Memoria della cartella (IndexedDB, solo Chrome/Edge) ------------------

const DB = 'dueldesk-web';
const STORE = 'impostazioni';
const CHIAVE = 'cartella';

function apriDB() {
  return new Promise((ok, ko) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error);
  });
}

async function operazione(modo, fn) {
  const db = await apriDB();
  try {
    return await new Promise((ok, ko) => {
      const tx = db.transaction(STORE, modo);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(req?.result);
      tx.onerror = () => ko(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function cartellaRicordata() {
  try { return (await operazione('readonly', (s) => s.get(CHIAVE))) ?? null; } catch { return null; }
}

async function ricordaCartella(handle) {
  try { await operazione('readwrite', (s) => s.put(handle, CHIAVE)); } catch { /* facoltativo */ }
}

export async function dimenticaCartella() {
  try { await operazione('readwrite', (s) => s.delete(CHIAVE)); } catch { /* facoltativo */ }
}

/** Permesso di lettura già concesso per la cartella ricordata (senza chiedere nulla). */
export async function permessoGiaConcesso(handle) {
  try { return (await handle.queryPermission({ mode: 'read' })) === 'granted'; } catch { return false; }
}

/** Chiede il permesso di lettura (serve un clic dell'utente). */
export async function chiediPermesso(handle) {
  try { return (await handle.requestPermission({ mode: 'read' })) === 'granted'; } catch { return false; }
}

// --- Scelta -----------------------------------------------------------------

/** Apre il selettore di cartelle; restituisce una sorgente o null se l'utente annulla. */
export async function scegliCartella(metodo) {
  if (metodo === 'cartella') {
    try {
      const handle = await window.showDirectoryPicker({ id: 'dueldesk', mode: 'read' });
      await ricordaCartella(handle);
      return new SorgenteCartella(handle);
    } catch (e) {
      if (e.name === 'AbortError') return null;
      throw e;
    }
  }
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.webkitdirectory = true;
    input.multiple = true;
    input.addEventListener('change', () => ok(input.files?.length ? new SorgenteElenco(input.files) : null));
    input.addEventListener('cancel', () => ok(null));
    input.click();
  });
}
