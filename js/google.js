// Accesso con l'account Google e lettura dell'archivio direttamente da Google Drive (sola lettura).
// Nessun server intermedio: il browser parla solo con Google.

import { GOOGLE_CLIENT_ID, GOOGLE_SCOPE, NOME_CARTELLA_DRIVE } from './config.js';
import { FILE } from './archivio.js';

export const googleConfigurato = () => Boolean(GOOGLE_CLIENT_ID);

const API = 'https://www.googleapis.com/drive/v3';
const CARTELLA = 'application/vnd.google-apps.folder';
const CHIAVE_TOKEN = 'dueldesk-google-token';
const CHIAVE_CARTELLA = 'dueldesk-drive-cartella';
const CACHE_IMMAGINI = 'dueldesk-immagini-v1';

// --- Token ------------------------------------------------------------------

let gisPronto = null;

function caricaGIS() {
  gisPronto ??= new Promise((ok, ko) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { gisPronto = null; ko(new Error('Impossibile contattare Google. Controlla la connessione e riprova.')); };
    document.head.append(s);
  });
  return gisPronto;
}

let token = null; // { valore, scade }

function leggiTokenSalvato() {
  try {
    const t = JSON.parse(sessionStorage.getItem(CHIAVE_TOKEN) ?? 'null');
    if (t && t.scade > Date.now() + 60_000) token = t;
  } catch { /* facoltativo */ }
  return token;
}

function salvaToken(t) {
  token = t;
  try { t ? sessionStorage.setItem(CHIAVE_TOKEN, JSON.stringify(t)) : sessionStorage.removeItem(CHIAVE_TOKEN); } catch { /* facoltativo */ }
}

/** Token ancora valido salvato in questa scheda del browser (dopo un ricaricamento). */
export const tokenValido = () => (token && token.scade > Date.now() + 60_000) || Boolean(leggiTokenSalvato());

/** Chiede l'accesso a Google (va chiamato da un clic: apre la finestrella di Google). */
export async function accedi() {
  await caricaGIS();
  return new Promise((ok, ko) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_SCOPE,
      prompt: '',
      callback: (r) => {
        if (r.error) return ko(new Error(r.error === 'access_denied' ? 'Accesso a Google Drive non concesso.' : `Accesso non riuscito (${r.error}).`));
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, GOOGLE_SCOPE)) {
          return ko(new Error('Serve il permesso di lettura di Google Drive: riprova e lascia la spunta su Google Drive.'));
        }
        salvaToken({ valore: r.access_token, scade: Date.now() + Number(r.expires_in) * 1000 });
        ok();
      },
      error_callback: (e) => ko(new Error(e?.type === 'popup_closed' ? 'Finestra di Google chiusa prima di finire.' : 'Accesso a Google non riuscito.')),
    });
    client.requestAccessToken();
  });
}

/** Esce: revoca il permesso dato a questa pagina e dimentica il token. */
export async function esci() {
  const t = token?.valore;
  salvaToken(null);
  try { localStorage.removeItem(CHIAVE_CARTELLA); } catch { /* facoltativo */ }
  if (t) {
    try { await caricaGIS(); window.google.accounts.oauth2.revoke(t, () => {}); } catch { /* facoltativo */ }
  }
}

export class SessioneScaduta extends Error {
  constructor() { super('Sessione Google scaduta: accedi di nuovo.'); }
}

async function chiamata(url) {
  if (!tokenValido()) throw new SessioneScaduta();
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token.valore}` } });
  if (r.status === 401) { salvaToken(null); throw new SessioneScaduta(); }
  if (!r.ok) throw new Error(`Google Drive ha risposto ${r.status}.`);
  return r;
}

// --- Sorgente Drive ---------------------------------------------------------

const virgolette = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Contenuto di una cartella di Drive: nome → { id, mimeType, md5Checksum }. */
async function elencaCartella(id) {
  const mappa = new Map();
  let pagina = '';
  do {
    const q = encodeURIComponent(`'${virgolette(id)}' in parents and trashed = false`);
    const campi = encodeURIComponent('nextPageToken, files(id, name, mimeType, md5Checksum)');
    const r = await chiamata(`${API}/files?q=${q}&fields=${campi}&pageSize=1000${pagina ? `&pageToken=${pagina}` : ''}`);
    const j = await r.json();
    for (const f of j.files ?? []) if (!mappa.has(f.name)) mappa.set(f.name, f);
    pagina = j.nextPageToken ?? '';
  } while (pagina);
  return mappa;
}

/** Trova la cartella Yu-Gi-Oh_TCG sul Drive (quella che contiene YGO-Database). */
async function trovaCartella() {
  try {
    const salvata = JSON.parse(localStorage.getItem(CHIAVE_CARTELLA) ?? 'null');
    if (salvata?.id) return salvata;
  } catch { /* facoltativo */ }

  const q = encodeURIComponent(`name = '${virgolette(NOME_CARTELLA_DRIVE)}' and mimeType = '${CARTELLA}' and trashed = false`);
  const r = await chiamata(`${API}/files?q=${q}&fields=${encodeURIComponent('files(id, name)')}&pageSize=20`);
  const candidate = (await r.json()).files ?? [];
  for (const c of candidate) {
    const figli = await elencaCartella(c.id);
    if (figli.get(FILE.database)?.mimeType === CARTELLA) {
      try { localStorage.setItem(CHIAVE_CARTELLA, JSON.stringify(c)); } catch { /* facoltativo */ }
      return c;
    }
  }
  throw new Error(`Cartella «${NOME_CARTELLA_DRIVE}» con l'archivio di DuelDesk non trovata su Google Drive.`);
}

export class SorgenteDrive {
  constructor(cartella) {
    this.cartella = cartella;
    this.nome = `Google Drive › ${cartella.name}`;
    this.elenchi = new Map(); // id cartella → Promise<Map>
  }

  static async apri() { return new SorgenteDrive(await trovaCartella()); }

  /** Nuova sorgente sulla stessa cartella, senza elenchi in memoria (per «Aggiorna»). */
  rinnova() { return new SorgenteDrive(this.cartella); }

  elenco(id) {
    if (!this.elenchi.has(id)) {
      const p = elencaCartella(id);
      p.catch(() => this.elenchi.delete(id));
      this.elenchi.set(id, p);
    }
    return this.elenchi.get(id);
  }

  async voce(percorso) {
    const parti = percorso.split('/');
    let id = this.cartella.id;
    let voce = null;
    for (const nome of parti) {
      voce = (await this.elenco(id)).get(nome);
      if (!voce) throw Object.assign(new Error(`File non trovato su Drive: ${percorso}`), { name: 'NotFoundError' });
      id = voce.id;
    }
    return voce;
  }

  /** Restituisce il file come Blob. Le immagini restano salvate nel browser (Cache Storage). */
  async file(percorso) {
    const voce = await this.voce(percorso);
    const url = `${API}/files/${voce.id}?alt=media`;
    const immagine = percorso.startsWith(`${FILE.immagini}/`);

    if (immagine && 'caches' in window) {
      const chiave = `https://dueldesk.cache/${voce.id}/${voce.md5Checksum ?? 'x'}`;
      try {
        const cache = await caches.open(CACHE_IMMAGINI);
        const salvata = await cache.match(chiave);
        if (salvata) return salvata.blob();
        const r = await chiamata(url);
        const blob = await r.blob();
        await cache.put(chiave, new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } }));
        return blob;
      } catch (e) {
        if (e instanceof SessioneScaduta) throw e;
        // Cache non disponibile (finestra privata…): si scarica e basta.
      }
    }
    return (await chiamata(url)).blob();
  }
}

/** Svuota le immagini salvate nel browser. */
export async function svuotaImmagini() {
  try { await caches.delete(CACHE_IMMAGINI); } catch { /* facoltativo */ }
}
