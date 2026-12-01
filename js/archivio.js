// Lettura dell'archivio di DuelDesk (sola lettura) e modello dei dati.
// Non dipende dall'interfaccia: riceve una "sorgente" che sa leggere un file per percorso.

export const FILE = {
  database: 'YGO-Database',
  stampe: 'YGO-Database/YGO-Collezione.json',
  set: 'YGO-Database/YGO-Set.json',
  movimenti: 'YGO-Database/YGO-Movimenti.json',
  immagini: 'YGO-Database/YGO-Immagini',
  storico: 'YGO-Lotti_Inventario/YGO-Storico.json',
};

export const VERSIONE_ARCHIVIO = 1;

export class ArchivioNonTrovato extends Error {
  constructor() {
    super('In questa cartella non c\'è l\'archivio di DuelDesk (manca YGO-Database/YGO-Collezione.json). ' +
          'Scegli la cartella Yu-Gi-Oh_TCG su Google Drive.');
  }
}

// --- Sorgenti ---------------------------------------------------------------

/** Cartella aperta con showDirectoryPicker (Chrome, Edge). */
export class SorgenteCartella {
  constructor(handle) { this.handle = handle; this.nome = handle.name; }

  async file(percorso) {
    const parti = percorso.split('/');
    let dir = this.handle;
    for (const p of parti.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
    return (await dir.getFileHandle(parti.at(-1))).getFile();
  }
}

/** Cartella scelta con <input webkitdirectory> (Firefox e altri browser da computer). */
export class SorgenteElenco {
  constructor(files) {
    this.mappa = new Map();
    let radice = '';
    for (const f of files) {
      const rel = f.webkitRelativePath || f.name;
      const i = rel.indexOf('/');
      radice = i > 0 ? rel.slice(0, i) : radice;
      this.mappa.set(i > 0 ? rel.slice(i + 1) : rel, f);
    }
    this.nome = radice;
  }

  async file(percorso) {
    const f = this.mappa.get(percorso);
    if (!f) throw Object.assign(new Error(`File non trovato: ${percorso}`), { name: 'NotFoundError' });
    return f;
  }
}

// --- Lettura ----------------------------------------------------------------

async function leggiJSON(sorgente, percorso, { facoltativo = false } = {}) {
  let file;
  try {
    file = await sorgente.file(percorso);
  } catch (e) {
    if (facoltativo) return null;
    if (percorso === FILE.stampe) throw new ArchivioNonTrovato();
    throw e;
  }
  const testo = await file.text();
  try {
    return JSON.parse(testo);
  } catch {
    throw new Error(`${percorso} non è leggibile (JSON non valido). Forse Google Drive lo sta ancora scaricando: riprova tra poco.`);
  }
}

const data = (s) => (s ? new Date(s) : null);

/** Legge tutto l'archivio e restituisce il modello. */
export async function leggiArchivio(sorgente) {
  const [stampe, set, movimenti, storico] = await Promise.all([
    leggiJSON(sorgente, FILE.stampe),
    leggiJSON(sorgente, FILE.set, { facoltativo: true }),
    leggiJSON(sorgente, FILE.movimenti, { facoltativo: true }),
    leggiJSON(sorgente, FILE.storico, { facoltativo: true }),
  ]);
  if (!stampe || !Array.isArray(stampe.prints)) throw new ArchivioNonTrovato();
  return new Archivio(sorgente, stampe, set, movimenti, storico);
}

export class Archivio {
  constructor(sorgente, stampe, set, movimenti, storico) {
    this.sorgente = sorgente;
    this.versione = stampe.version;
    this.aggiornato = data(stampe.updated);
    this.versioneNuova = (stampe.version ?? 1) > VERSIONE_ARCHIVIO;

    this.stampe = stampe.prints.map((p) => ({
      ...p,
      cardTypes: p.cardTypes ?? [],
      linkArrows: p.linkArrows ?? [],
      lots: p.lots ?? [],
      notes: p.notes ?? '',
      firstAdded: data(p.firstAdded),
      lastAdded: data(p.lastAdded),
    }));
    this.set = (set?.sets ?? []).map((s) => ({ ...s, added: data(s.added) }));
    this.movimenti = (movimenti?.movements ?? []).map((m) => ({ ...m, date: data(m.date) }));
    this.storico = Array.isArray(storico) ? storico : [];

    this.setPerCodice = new Map(this.set.map((s) => [s.code, s]));
    this.perChiave = new Map(this.stampe.map((p) => [p.key, p]));
    this.movimentiPerChiave = new Map();
    for (const m of this.movimenti) {
      if (!this.movimentiPerChiave.has(m.key)) this.movimentiPerChiave.set(m.key, []);
      this.movimentiPerChiave.get(m.key).push(m);
    }
    for (const l of this.movimentiPerChiave.values()) l.sort((a, b) => a.date - b.date);

    this.immagini = new Map(); // nome file → object URL (o null se manca)
  }

  get totali() {
    return {
      stampe: this.stampe.length,
      copie: this.stampe.reduce((s, p) => s + (p.quantity ?? 0), 0),
      set: new Set(this.stampe.map((p) => p.setCode).filter(Boolean)).size,
    };
  }

  /** Altre stampe possedute della stessa carta (stesso passcode), come sul Mac. */
  altreStampe(p) {
    if (p.passcode == null) return [];
    return this.stampe
      .filter((o) => o.passcode === p.passcode && o.key !== p.key)
      .sort((a, b) => a.code.localeCompare(b.code));
  }

  movimentiDi(p) { return this.movimentiPerChiave.get(p.key) ?? []; }

  /** URL dell'immagine della stampa (letta dalla cartella), o null se non c'è. */
  async immagine(p) {
    const nome = p.image;
    if (!nome) return null;
    if (this.immagini.has(nome)) return this.immagini.get(nome);
    const promessa = this.sorgente.file(`${FILE.immagini}/${nome}`)
      .then((f) => URL.createObjectURL(f))
      .catch(() => null);
    this.immagini.set(nome, promessa);
    const url = await promessa;
    this.immagini.set(nome, url);
    return url;
  }

  /** Libera le immagini in memoria (prima di rileggere l'archivio). */
  chiudi() {
    for (const v of this.immagini.values()) if (typeof v === 'string') URL.revokeObjectURL(v);
    this.immagini.clear();
  }
}
