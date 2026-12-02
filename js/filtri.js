// Ricerca, filtri e ordinamento della Collezione, portati da CollectionDB.swift (Terms, filtered, PrintSort).

import { nomeLingua } from './formato.js';

// --- Termini nelle varie lingue (Terms) --------------------------------------
// Le schede hanno i termini nella lingua della copia (DARK, OSCURITÀ, 闇 / DARK…).
// Per i filtri si riportano tutti alla chiave inglese, mostrata col termine ufficiale italiano.

const ATTRIBUTI = {
  DARK: 'OSCURITÀ', LIGHT: 'LUCE', EARTH: 'TERRA', WATER: 'ACQUA',
  FIRE: 'FUOCO', WIND: 'VENTO', DIVINE: 'DIVINO',
};
const TIPI = {
  'Aqua': 'Acqua', 'Beast': 'Bestia', 'Beast-Warrior': 'Guerriero-Bestia', 'Creator God': 'Divinità Creatrice',
  'Cyberse': 'Cyberso', 'Dinosaur': 'Dinosauro', 'Divine-Beast': 'Divinità-Bestia', 'Dragon': 'Drago',
  'Fairy': 'Fata', 'Fiend': 'Demone', 'Fish': 'Pesce', 'Illusion': 'Illusione', 'Insect': 'Insetto',
  'Machine': 'Macchina', 'Plant': 'Pianta', 'Psychic': 'Psichico', 'Pyro': 'Pyro', 'Reptile': 'Rettile',
  'Rock': 'Roccia', 'Sea Serpent': 'Serpente Marino', 'Spellcaster': 'Incantatore', 'Thunder': 'Tuono',
  'Warrior': 'Guerriero', 'Winged Beast': 'Bestia Alata', 'Wyrm': 'Wyrm', 'Zombie': 'Zombie',
};
const TIPI_CARTA = {
  Normal: 'Normale', Effect: 'Effetto', Fusion: 'Fusione', Ritual: 'Rituale', Synchro: 'Synchro',
  Xyz: 'Xyz', Link: 'Link', Pendulum: 'Pendulum', Tuner: 'Tuner', Flip: 'Scoprire',
  Gemini: 'Gemello', Spirit: 'Spirito', Toon: 'Toon', Union: 'Unione',
};

const ORDINE_RARITA = ['Common', 'Short Print', 'Rare', 'Super Rare', 'Ultra Rare', 'Ultimate Rare',
  'Secret Rare', 'Prismatic Secret Rare', 'Quarter Century Secret Rare',
  'Starlight Rare', "Collector's Rare", 'Ghost Rare'];

const rangoRarita = (r) => {
  const i = ORDINE_RARITA.indexOf(r);
  return i >= 0 ? String(i).padStart(2, '0') : `99${r}`;
};

/** Le carte giapponesi hanno "giapponese / inglese": conta la parte inglese. */
const inglese = (v) => v.split(' / ').at(-1).trim();

function chiave(v, tabella) {
  if (!v) return null;
  const e = inglese(v);
  if (e in tabella) return e;
  const trovata = Object.entries(tabella).find(([, it]) => it.localeCompare(e, 'it', { sensitivity: 'accent' }) === 0);
  return trovata ? trovata[0] : e;
}

export const chiaveAttributo = (v) => chiave(v, ATTRIBUTI);
export const chiaveTipo = (v) => chiave(v, TIPI);
export const chiaveTipoCarta = (v) => chiave(v, TIPI_CARTA);

// --- Edizione ------------------------------------------------------------------

const EDIZIONE_BREVE = { '1a Edizione': '1a Ed.', 'Unlimited': 'Unlimited', 'Limited Edition': 'Limited Ed.' };
export const edizioneBreve = (e) => (e ? EDIZIONE_BREVE[e] ?? e : '—');
export const etichettaEdizione = (e) => (e ? e : 'Senza edizione');

// --- Ricerca -------------------------------------------------------------------

/** Minuscole e senza accenti, come CollectionDB.fold. */
export const piega = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('it');

// --- Definizione dei filtri ------------------------------------------------------

/**
 * Ogni filtro: id, etichetta, valore della stampa (o lista di valori), valori possibili ordinati
 * ed etichetta di un valore. Mostra solo i valori presenti nella collezione, come sul Mac.
 */
export const FILTRI = [
  {
    id: 'lingua', etichetta: 'Lingua', tutti: 'Tutte',
    valore: (p) => p.language ?? null,
    nome: (v) => nomeLingua(v),
    ordina: (a, b) => a.localeCompare(b),
  },
  {
    id: 'set', etichetta: 'Set', tutti: 'Tutti',
    valore: (p) => p.setCode ?? null,
    nome: (v, archivio) => {
      const s = archivio.setPerCodice.get(v);
      return s ? `${s.name} (${v})` : v;
    },
    ordina: (a, b, archivio) => (archivio.setPerCodice.get(a)?.name ?? a).localeCompare(archivio.setPerCodice.get(b)?.name ?? b),
  },
  {
    id: 'rarita', etichetta: 'Rarità', tutti: 'Tutte',
    valore: (p) => p.rarity,
    nome: (v) => v,
    ordina: (a, b) => rangoRarita(a).localeCompare(rangoRarita(b)),
  },
  {
    id: 'edizione', etichetta: 'Edizione', tutti: 'Tutte',
    valore: (p) => p.edition ?? '',
    nome: etichettaEdizione,
    ordina: (a, b) => (a || '~').localeCompare(b || '~'),
  },
  {
    id: 'carta', etichetta: 'Carta', tutti: 'Tutte',
    valore: (p) => p.kind ?? null,
    nome: (v) => v,
    ordina: (a, b) => {
      const o = ['Mostro', 'Magia', 'Trappola'];
      const ia = o.indexOf(a), ib = o.indexOf(b);
      return ((ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib)) || a.localeCompare(b);
    },
  },
  {
    id: 'attributo', etichetta: 'Attributo', tutti: 'Tutti',
    valore: (p) => chiaveAttributo(p.attribute),
    nome: (v) => ATTRIBUTI[v] ?? v,
    ordina: (a, b) => (ATTRIBUTI[a] ?? a).localeCompare(ATTRIBUTI[b] ?? b, 'it'),
  },
  {
    id: 'tipo', etichetta: 'Tipo', tutti: 'Tutti',
    valore: (p) => chiaveTipo(p.monsterType),
    nome: (v) => TIPI[v] ?? v,
    ordina: (a, b) => (TIPI[a] ?? a).localeCompare(TIPI[b] ?? b, 'it'),
  },
  {
    id: 'tipocarta', etichetta: 'Tipo carta', tutti: 'Tutti',
    valore: (p) => p.cardTypes.map(chiaveTipoCarta).filter(Boolean),
    nome: (v) => TIPI_CARTA[v] ?? v,
    ordina: (a, b) => (TIPI_CARTA[a] ?? a).localeCompare(TIPI_CARTA[b] ?? b, 'it'),
  },
];

const corrisponde = (f, p, scelto) => {
  const v = f.valore(p);
  return Array.isArray(v) ? v.includes(scelto) : v === scelto;
};

/** Valori presenti nella collezione per un filtro, ordinati. */
export function valoriFiltro(f, archivio) {
  const insieme = new Set();
  for (const p of archivio.stampe) {
    const v = f.valore(p);
    for (const x of Array.isArray(v) ? v : [v]) if (x != null) insieme.add(x);
  }
  return [...insieme].sort((a, b) => f.ordina(a, b, archivio));
}

// --- Ordinamento (PrintSort) -------------------------------------------------------

export const ORDINAMENTI = [
  { id: 'codice', etichetta: 'Codice', confronta: (a, b) => a.code.localeCompare(b.code) },
  { id: 'nome', etichetta: 'Nome', confronta: (a, b) => a.name.localeCompare(b.name, 'it') },
  { id: 'rarita', etichetta: 'Rarità', confronta: (a, b) => rangoRarita(a.rarity).localeCompare(rangoRarita(b.rarity)) },
  { id: 'inserimento', etichetta: 'Data di inserimento', discendente: true, confronta: (a, b) => (b.firstAdded ?? 0) - (a.firstAdded ?? 0) },
  { id: 'quantita', etichetta: 'Quantità', discendente: true, confronta: (a, b) => b.quantity - a.quantity },
];

// --- Applicazione ----------------------------------------------------------------------

/**
 * Stampe da mostrare.
 * @param {object} vista { testo, filtri: {id: valore}, ordine: id, inverso: bool }
 */
export function filtra(archivio, vista) {
  const parole = piega(vista.testo).split(/\s+/).filter(Boolean);
  const attivi = FILTRI.filter((f) => vista.filtri[f.id] != null);
  const elenco = archivio.stampe.filter((p) => {
    for (const f of attivi) if (!corrisponde(f, p, vista.filtri[f.id])) return false;
    if (!parole.length) return true;
    p._testo ??= piega([p.name, p.code, p.rarity, p.edition ?? '', p.text ?? '',
      archivio.setPerCodice.get(p.setCode ?? '')?.name ?? '', p.monsterType ?? '',
      p.attribute ?? '', p.cardTypes.join(' '), p.notes].join(' '));
    return parole.every((w) => p._testo.includes(w));
  });
  const o = ORDINAMENTI.find((x) => x.id === vista.ordine) ?? ORDINAMENTI[0];
  const segno = vista.inverso ? -1 : 1;
  return elenco.sort((a, b) => segno * o.confronta(a, b) || a.key.localeCompare(b.key));
}

/** Pillole dei filtri attivi: [{ id, testo }]. */
export function filtriAttivi(archivio, vista) {
  return FILTRI.filter((f) => vista.filtri[f.id] != null)
    .map((f) => ({ id: f.id, testo: f.nome(vista.filtri[f.id], archivio) }));
}
