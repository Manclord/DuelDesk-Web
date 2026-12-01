// Testi e regole di presentazione, portati dall'app per Mac (CollectionView.swift, Rarity.swift, API.swift).

export const LINGUE = {
  EN: 'Inglese', IT: 'Italiano', DE: 'Tedesco', FR: 'Francese',
  ES: 'Spagnolo', PT: 'Portoghese', JP: 'Giapponese', KR: 'Coreano',
};

export const nomeLingua = (l) => LINGUE[l ?? ''] ?? (l ?? '');

const RARITA_TCG = {
  'Common': 'C', 'Rare': 'R', 'Super Rare': 'SR', 'Ultra Rare': 'UR', 'Secret Rare': 'SE',
  'Ultimate Rare': 'UL', 'Ghost Rare': 'GR', 'Quarter Century Secret Rare': 'QCSE',
  'Starlight Rare': 'STAR', "Collector's Rare": 'RC', 'Gold Rare': 'RO', 'Gold Secret Rare': 'GSE',
  'Premium Gold Rare': 'PG', 'Prismatic Secret Rare': 'PSE', 'Platinum Secret Rare': 'PLSE',
  'Platinum Rare': 'PLR', 'Starfoil Rare': 'SFR', 'Shatterfoil Rare': 'SHR', 'Mosaic Rare': 'MSR',
  'Grand Master Rare': 'GMR', 'Extra Secret Rare': 'ESE', '10000 Secret Rare': '10000SE',
  'Parallel Rare': 'PR', 'Ultra Parallel Rare': 'UPR', 'Super Parallel Rare': 'SHPR',
};

const RARITA_OCG = {
  'Common': 'C', 'Rare': 'R', 'Super Rare': 'SR', 'Ultra Rare': 'UR', 'Secret Rare': 'SE',
  'Ultimate Rare': 'UL', 'Ghost Rare': 'GR', 'Holographic Rare': 'HGR',
  'Quarter Century Secret Rare': 'QCSE', 'Starlight Rare': 'STAR', "Collector's Rare": 'RC',
  'Gold Rare': 'RO', 'Gold Secret Rare': 'GSE', 'Premium Gold Rare': 'PG',
  'Prismatic Secret Rare': 'PSE', 'Platinum Secret Rare': 'PLSE', 'Platinum Rare': 'PLR',
  'Grand Master Rare': 'GMR', 'Extra Secret Rare': 'ESE', '10000 Secret Rare': '10000SE',
  'Parallel Rare': 'PR', 'Normal Parallel Rare': 'NPR', 'Ultra Parallel Rare': 'UPR',
  'Super Parallel Rare': 'SPR', 'Millennium Rare': 'MLR',
};

/** Sigla della rarità (UR, SE…), come nella griglia del Mac. */
export function siglaRarita(p) {
  const mappa = p.language === 'JP' ? RARITA_OCG : RARITA_TCG;
  return mappa[p.rarity] ?? p.rarity;
}

export const isOverFrame = (p) => Boolean(p.artFormat);

/** Riga sotto la miniatura: CODICE · SIGLA [· OF]. */
export const rigaCodice = (p) => [p.code, siglaRarita(p), isOverFrame(p) ? 'OF' : null].filter(Boolean).join(' · ');

const dataLunga = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const dataBreve = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const dataOra = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const formatoData = {
  lunga: (d) => (d ? dataLunga.format(d) : ''),
  breve: (d) => (d ? dataBreve.format(d) : ''),
  conOra: (d) => (d ? dataOra.format(d) : ''),
};

/** Tipo della carta. Per le carte OCG ogni voce è "giapponese / inglese": due righe, una per lingua. */
export function testoTipo(tipi) {
  const coppie = tipi.map((t) => t.split(' / '));
  if (!coppie.every((c) => c.length === 2)) return tipi.join(' / ');
  return coppie.map((c) => c[0]).join(' / ') + '\n' + coppie.map((c) => c[1]).join(' / ');
}

/** Righe della scheda, nello stesso ordine del Mac (rows di CollectionView.swift). */
export function righeScheda(p, archivio) {
  const r = [];
  const s = archivio.setPerCodice.get(p.setCode ?? '');
  if (s) {
    r.push(['Set', s.name]);
    if (s.releaseDate) r.push(['Uscita', s.releaseDate]);
  }
  if (p.kind) r.push(['Carta', p.kind]);
  if (p.attribute) r.push(['Attributo', p.attribute]);
  const tipi = [...(p.monsterType ? [p.monsterType] : []), ...p.cardTypes];
  if (tipi.length) r.push(['Tipo', testoTipo(tipi)]);
  if (p.icon) r.push(['Icona', p.icon]);
  if (p.level != null) r.push(['Livello', String(p.level)]);
  if (p.rank != null) r.push(['Rango', String(p.rank)]);
  if (p.linkRating != null) r.push(['Link', String(p.linkRating)]);
  if (p.linkArrows.length) r.push(['Frecce Link', p.linkArrows.join(', ')]);
  if (p.pendulumScale != null) r.push(['Scala', String(p.pendulumScale)]);
  if (p.atk != null) r.push(['ATK / DEF', `${p.atk} / ${p.def ?? '—'}`]);
  if (p.passcode != null) r.push(['Passcode', String(p.passcode).padStart(8, '0')]);
  if (p.firstAdded) r.push(['Inserita', formatoData.lunga(p.firstAdded)]);
  if (p.lots.length) r.push(['Lotti', p.lots.map((l) => l.replace('YGO-Lotto_', '')).join(', ')]);
  return r;
}

/** Lotto di un movimento: "prima dei lotti" per gli inserimenti fatti in Collections. */
export function etichettaLotto(m) {
  if (m.lot) return m.lot.replace('YGO-Lotto_', 'Lotto ');
  return m.origin === 'Collections' ? 'prima dei lotti' : (m.origin ?? '');
}

export const plurale = (n, uno, molti) => `${n.toLocaleString('it-IT')} ${n === 1 ? uno : molti}`;
