// DuelDesk Web: avvio, schermate e interazione.

import { leggiArchivio, SorgenteCartella } from './archivio.js';
import {
  metodoDisponibile, cartellaRicordata, permessoGiaConcesso, chiediPermesso,
  scegliCartella, dimenticaCartella,
} from './cartella.js';
import {
  googleConfigurato, tokenValido, accedi, esci, SorgenteDrive, svuotaImmagini,
} from './google.js';
import {
  nomeLingua, rigaCodice, righeScheda, etichettaLotto, formatoData, plurale, isOverFrame,
} from './formato.js';

const app = document.getElementById('app');

const stato = {
  metodo: null,        // cartella sul computer: "cartella" | "elenco" | null
  google: false,       // accesso con Google disponibile (ID client configurato)
  archivio: null,
  selezione: null,     // chiave della stampa aperta
  errore: null,
  handle: null,        // cartella ricordata (Chrome, Edge)
};

const CHIAVE_FONTE = 'dueldesk-fonte'; // ultima fonte usata: "google" | "cartella"
function ricordaFonte(f) { try { localStorage.setItem(CHIAVE_FONTE, f); } catch { /* facoltativo */ } }
function fonteRicordata() { try { return localStorage.getItem(CHIAVE_FONTE); } catch { return null; } }

// --- Utilità DOM (sempre textContent: i dati non diventano mai HTML) -------

function el(tag, attr = {}, ...figli) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of figli.flat()) {
    if (f == null || f === false) continue;
    n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return n;
}

const icona = (nome, attr = {}) => el('span', { class: 'icona', 'aria-hidden': 'true', ...attr }, nome);

function pulsanteIcona(nome, etichetta, onclick) {
  return el('button', { class: 'icon-button', type: 'button', title: etichetta, 'aria-label': etichetta, onclick }, icona(nome));
}

const espansa = () => matchMedia('(min-width: 840px)').matches;

// --- Avvio ------------------------------------------------------------------

async function avvia() {
  stato.google = googleConfigurato();
  stato.metodo = metodoDisponibile();
  if (!stato.google && !stato.metodo) return mostraTelefono();

  if (stato.metodo === 'cartella') stato.handle = await cartellaRicordata();

  // Riapre da sé l'ultima fonte, se non serve un clic.
  const fonte = fonteRicordata();
  if (stato.google && fonte !== 'cartella' && tokenValido()) return apriDrive();
  if (fonte !== 'google' && stato.handle && await permessoGiaConcesso(stato.handle)) {
    return apri(new SorgenteCartella(stato.handle));
  }
  mostraInizio();
}

/** Apre una sorgente (Google Drive, cartella scelta o ricordata, o nelle prove un'altra sorgente). */
export async function apri(sorgente) {
  mostraCaricamento(sorgente instanceof SorgenteDrive ? 'Lettura da Google Drive…' : 'Lettura dell\'archivio…');
  try {
    const nuovo = await leggiArchivio(sorgente);
    stato.archivio?.chiudi();
    stato.archivio = nuovo;
    stato.errore = null;
    if (stato.selezione && !nuovo.perChiave.has(stato.selezione)) stato.selezione = null;
    mostraCollezione();
  } catch (e) {
    console.error(e);
    stato.errore = e.message || String(e);
    mostraInizio();
  }
}

async function apriDrive() {
  mostraCaricamento('Ricerca della cartella su Google Drive…');
  try {
    const s = await SorgenteDrive.apri();
    ricordaFonte('google');
    await apri(s);
  } catch (e) {
    console.error(e);
    stato.errore = e.message || String(e);
    mostraInizio();
  }
}

/** Clic su «Accedi con Google»: finestrella di Google, poi lettura. */
async function accediGoogle() {
  try {
    if (!tokenValido()) await accedi();
    await apriDrive();
  } catch (e) {
    stato.errore = e.message || String(e);
    mostraInizio();
  }
}

async function esciGoogle() {
  await esci();
  await svuotaImmagini();
  try { localStorage.removeItem(CHIAVE_FONTE); } catch { /* facoltativo */ }
  stato.archivio?.chiudi();
  stato.archivio = null;
  stato.selezione = null;
  stato.errore = null;
  mostraInizio();
}

/** «Aggiorna»: rilegge i file dalla stessa fonte. */
async function aggiorna() {
  const s = stato.archivio?.sorgente;
  if (s instanceof SorgenteDrive) {
    try { if (!tokenValido()) await accedi(); } catch (e) { stato.errore = e.message; return mostraInizio(); }
    return apri(s.rinnova());
  }
  if (stato.metodo === 'elenco') return scegli();
  return apri(s);
}

async function scegli() {
  try {
    const s = await scegliCartella(stato.metodo);
    if (s) {
      ricordaFonte('cartella');
      if (s instanceof SorgenteCartella) stato.handle = s.handle;
      await apri(s);
    }
  } catch (e) {
    stato.errore = e.message || String(e);
    mostraInizio();
  }
}

async function riapri(handle) {
  if (await chiediPermesso(handle)) { ricordaFonte('cartella'); return apri(new SorgenteCartella(handle)); }
  stato.errore = 'Permesso di lettura non concesso. Riprova o scegli di nuovo la cartella.';
  mostraInizio();
}

async function altraCartella() {
  await dimenticaCartella();
  stato.handle = null;
  scegli();
}

// --- Schermate di servizio --------------------------------------------------

function logo() {
  return el('img', { class: 'logo', src: 'img/icona-192.png', alt: '', width: 96, height: 96 });
}

function mostraTelefono() {
  app.replaceChildren(el('main', { class: 'schermata-centrale' },
    logo(),
    el('h1', { class: 'headline-medium' }, 'DuelDesk Web si usa da computer'),
    el('p', { class: 'body-large testo-variante' },
      'Questo browser non può aprire la cartella della collezione su Google Drive. ',
      'Apri questa pagina da Chrome o Edge su un PC o un Mac con Google Drive per desktop.'),
  ));
}

function mostraCaricamento(testo) {
  app.replaceChildren(el('main', { class: 'schermata-centrale' },
    el('div', { class: 'indicatore', role: 'progressbar', 'aria-label': 'Caricamento' }),
    el('p', { class: 'body-large testo-variante' }, testo),
  ));
}

function mostraInizio() {
  const principali = [];
  const secondarie = [];

  if (stato.google) {
    principali.push(el('button', { class: 'filled-button', type: 'button', onclick: accediGoogle },
      icona('login'), 'Accedi con Google'));
  }
  if (stato.metodo) {
    const tipo = stato.google ? 'text-button' : 'filled-button';
    const lista = stato.google ? secondarie : principali;
    if (stato.handle) {
      lista.push(el('button', { class: tipo, type: 'button', onclick: () => riapri(stato.handle) },
        icona('folder_open'), `Riapri «${stato.handle.name}» dal computer`));
      lista.push(el('button', { class: 'text-button', type: 'button', onclick: altraCartella }, 'Scegli un\'altra cartella'));
    } else {
      lista.push(el('button', { class: tipo, type: 'button', onclick: scegli },
        icona('folder_open'), stato.google ? 'Usa una cartella sul computer' : 'Scegli la cartella'));
    }
  }

  const intro = stato.google
    ? ['Consulta la tua collezione Yu-Gi-Oh! in sola lettura. Accedi con Google: la pagina legge la cartella ',
       el('strong', {}, 'Yu-Gi-Oh_TCG'), ' direttamente dal tuo Drive.']
    : ['Consulta la tua collezione Yu-Gi-Oh! in sola lettura. Scegli la cartella ',
       el('strong', {}, 'Yu-Gi-Oh_TCG'), ' di Google Drive (Il mio Drive › Collezionismo › Yu-Gi-Oh_TCG).'];

  const nota = stato.google
    ? 'Solo lettura: la pagina non modifica nulla su Drive e i dati non passano da altri server, solo fra Google e il tuo browser.'
    : 'I file restano sul tuo computer: la pagina li legge e basta, senza inviarli da nessuna parte.';

  app.replaceChildren(el('main', { class: 'schermata-centrale' },
    logo(),
    el('h1', { class: 'display-small' }, 'DuelDesk Web'),
    el('p', { class: 'body-large testo-variante' }, intro),
    stato.errore && el('div', { class: 'banner-errore', role: 'alert' }, icona('error'), el('span', {}, stato.errore)),
    el('div', { class: 'azioni' }, principali),
    secondarie.length ? el('div', { class: 'azioni secondarie' }, secondarie) : null,
    el('p', { class: 'body-small testo-variante nota' }, icona('lock'), nota,
      !stato.google && stato.metodo === 'elenco' ? ' In questo browser la cartella va scelta a ogni apertura (con Chrome o Edge viene ricordata).' : ''),
  ));
}

// --- Collezione -------------------------------------------------------------

let osservatore = null;

function mostraCollezione() {
  const a = stato.archivio;
  const t = a.totali;
  const daDrive = a.sorgente instanceof SorgenteDrive;

  const barra = el('header', { class: 'top-app-bar' },
    el('img', { class: 'logo-piccolo', src: 'img/icona-32.png', alt: '', width: 32, height: 32 }),
    el('div', { class: 'titoli' },
      el('h1', { class: 'title-large' }, 'DuelDesk'),
      el('p', { class: 'body-small testo-variante' },
        a.aggiornato ? `Archivio aggiornato il ${formatoData.conOra(a.aggiornato)}` : 'Archivio')),
    el('div', { class: 'azioni-barra' },
      // Con <input webkitdirectory> i file sono un'istantanea: per rileggerli va scelta di nuovo la cartella.
      pulsanteIcona('refresh', !daDrive && stato.metodo === 'elenco'
        ? 'Aggiorna (scegli di nuovo la cartella)' : 'Aggiorna (rilegge i file)', aggiorna),
      pulsanteTema(),
      daDrive
        ? pulsanteIcona('logout', 'Esci da Google', esciGoogle)
        : pulsanteIcona('folder_open', stato.metodo === 'cartella' ? 'Scegli un\'altra cartella' : 'Scegli di nuovo la cartella',
          stato.metodo === 'cartella' ? altraCartella : scegli)),
  );

  const riepilogo = el('div', { class: 'riepilogo' },
    el('span', { class: 'chip-info' }, icona('style'), plurale(t.stampe, 'stampa', 'stampe')),
    el('span', { class: 'chip-info' }, icona('content_copy'), plurale(t.copie, 'copia', 'copie')),
    el('span', { class: 'chip-info' }, icona('collections_bookmark'), plurale(t.set, 'set', 'set')),
  );

  const avvisi = a.versioneNuova
    ? el('div', { class: 'banner-errore', role: 'status' }, icona('info'),
      el('span', {}, 'Archivio di una versione più recente di DuelDesk: alcuni dati potrebbero non comparire. Ricarica la pagina per avere l\'ultima versione.'))
    : null;

  const stampe = [...a.stampe].sort((x, y) => x.code.localeCompare(y.code) || x.rarity.localeCompare(y.rarity));
  const griglia = el('ul', { class: 'griglia', 'aria-label': 'Carte della collezione' },
    stampe.map((p) => el('li', {}, tessera(p))));

  const contenuto = el('section', { class: 'pannello-elenco' }, riepilogo, avvisi, griglia);
  const dettaglio = el('aside', { class: 'pannello-dettaglio', id: 'dettaglio', 'aria-label': 'Scheda della carta' });

  app.replaceChildren(el('div', { class: 'layout' }, barra, el('main', { class: 'corpo' }, contenuto, dettaglio)));

  osservatore?.disconnect();
  osservatore = new IntersectionObserver((voci) => {
    for (const v of voci) {
      if (!v.isIntersecting) continue;
      osservatore.unobserve(v.target);
      caricaImmagine(v.target);
    }
  }, { rootMargin: '400px' });
  for (const img of griglia.querySelectorAll('img[data-chiave]')) osservatore.observe(img);

  disegnaDettaglio();
}

function tessera(p) {
  return el('button', {
    class: 'tessera', type: 'button', dataset: { chiave: p.key },
    'aria-label': `${p.name}, ${rigaCodice(p)}${p.quantity > 1 ? `, ${p.quantity} copie` : ''}`,
    'aria-pressed': String(stato.selezione === p.key),
    onclick: () => seleziona(p.key),
  },
  el('div', { class: 'immagine-carta' },
    el('img', { alt: '', dataset: { chiave: p.key }, decoding: 'async' }),
    p.quantity > 1 ? el('span', { class: 'badge-quantita' }, `×${p.quantity}`) : null),
  el('span', { class: 'nome-carta title-small' }, p.name),
  el('span', { class: 'codice-carta label-small' }, rigaCodice(p)));
}

async function caricaImmagine(img) {
  const p = stato.archivio.perChiave.get(img.dataset.chiave);
  const url = p ? await stato.archivio.immagine(p) : null;
  if (url) { img.src = url; img.closest('.immagine-carta')?.classList.add('caricata'); }
  else img.closest('.immagine-carta')?.classList.add('mancante');
}

function seleziona(chiave) {
  const prima = stato.selezione;
  stato.selezione = chiave;
  for (const b of app.querySelectorAll('.tessera')) b.setAttribute('aria-pressed', String(b.dataset.chiave === chiave));
  if (!espansa() && !prima) history.pushState({ scheda: chiave }, '');
  disegnaDettaglio();
}

function chiudiDettaglio() {
  if (!espansa() && history.state?.scheda) { history.back(); return; }
  stato.selezione = null;
  for (const b of app.querySelectorAll('.tessera')) b.setAttribute('aria-pressed', 'false');
  disegnaDettaglio();
}

addEventListener('popstate', () => {
  if (stato.selezione) {
    stato.selezione = null;
    for (const b of app.querySelectorAll('.tessera')) b.setAttribute('aria-pressed', 'false');
    disegnaDettaglio();
  }
});

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stato.selezione && !espansa()) chiudiDettaglio();
});

function disegnaDettaglio() {
  const box = document.getElementById('dettaglio');
  if (!box) return;
  const a = stato.archivio;
  const p = stato.selezione && a.perChiave.get(stato.selezione);
  document.body.classList.toggle('scheda-aperta', Boolean(p));

  if (!p) {
    box.replaceChildren(el('div', { class: 'vuoto' },
      icona('playing_cards', { class: 'icona grande' }),
      el('p', { class: 'title-medium' }, 'Scegli una carta'),
      el('p', { class: 'body-medium testo-variante' }, 'La scheda completa compare qui.')));
    return;
  }

  const img = el('img', { alt: `${p.name} (${p.code})`, decoding: 'async' });
  const cornice = el('div', { class: 'immagine-scheda' }, img);
  a.immagine(p).then((url) => {
    if (url) { img.src = url; cornice.classList.add('caricata'); } else cornice.classList.add('mancante');
  });

  const badge = [
    el('span', { class: 'chip-info' }, icona('language'), nomeLingua(p.language)),
    isOverFrame(p) ? el('span', { class: 'chip-info' }, icona('open_in_full'), 'Over Frame') : null,
    p.artwork === 'Alternativa' ? el('span', { class: 'chip-info' }, icona('palette'), 'Illustrazione alternativa') : null,
  ];

  const griglia = el('dl', { class: 'dati' },
    righeScheda(p, a).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));

  const testo = (titolo, t) => (t ? el('section', { class: 'blocco' },
    el('h3', { class: 'label-large testo-variante' }, titolo), el('p', { class: 'body-medium testo-carta' }, t)) : null);

  const altre = a.altreStampe(p);
  const movimenti = a.movimentiDi(p);

  box.replaceChildren(
    el('div', { class: 'barra-scheda' },
      pulsanteIcona('arrow_back', 'Torna alla collezione', chiudiDettaglio),
      el('span', { class: 'title-medium' }, 'Scheda')),
    el('div', { class: 'contenuto-scheda' },
      cornice,
      el('div', { class: 'intestazione' },
        el('h2', { class: 'headline-small' }, p.name),
        el('p', { class: 'body-medium mono testo-variante' }, [p.code, p.rarity, p.edition].filter(Boolean).join(' · '))),
      el('div', { class: 'riga-badge' },
        el('span', { class: 'chip-quantita' }, `Quantità ×${p.quantity}`), badge),
      griglia,
      testo('Effetto Pendulum', p.pendulumEffect),
      testo('Testo della carta', p.text),
      p.notes ? testo('Note', p.notes) : null,
      altre.length ? el('section', { class: 'blocco' },
        el('h3', { class: 'label-large testo-variante' }, 'Altre stampe possedute'),
        el('ul', { class: 'lista' }, altre.map((o) => el('li', {},
          el('button', { class: 'voce-lista', type: 'button', onclick: () => seleziona(o.key) },
            el('span', { class: 'mono' }, o.code),
            el('span', {}, o.rarity),
            o.edition ? el('span', { class: 'testo-variante' }, o.edition) : null,
            el('span', { class: 'spinta mono testo-variante' }, `×${o.quantity}`)))))) : null,
      movimenti.length ? el('section', { class: 'blocco' },
        el('h3', { class: 'label-large testo-variante' }, 'Inserimenti'),
        el('ul', { class: 'lista compatta' }, movimenti.map((m) => el('li', { class: 'voce-lista statica body-small' },
          el('span', {}, formatoData.breve(m.date)),
          el('span', { class: 'mono' }, m.delta > 0 ? `+${m.delta}` : String(m.delta)),
          el('span', { class: 'spinta testo-variante' }, etichettaLotto(m)))))) : null,
    ),
  );
  box.scrollTop = 0;
}

// --- Tema -------------------------------------------------------------------

const TEMI = [
  { id: null, icona: 'brightness_auto', etichetta: 'Aspetto: Sistema' },
  { id: 'light', icona: 'light_mode', etichetta: 'Aspetto: Chiaro' },
  { id: 'dark', icona: 'dark_mode', etichetta: 'Aspetto: Scuro' },
];

function pulsanteTema() {
  const attuale = () => TEMI.findIndex((t) => t.id === (document.documentElement.dataset.theme ?? null));
  const b = pulsanteIcona(TEMI[attuale()].icona, TEMI[attuale()].etichetta, () => {
    const nuovo = TEMI[(attuale() + 1) % TEMI.length];
    if (nuovo.id) document.documentElement.dataset.theme = nuovo.id;
    else delete document.documentElement.dataset.theme;
    try { nuovo.id ? localStorage.setItem('dueldesk-tema', nuovo.id) : localStorage.removeItem('dueldesk-tema'); } catch { /* facoltativo */ }
    b.querySelector('.icona').textContent = nuovo.icona;
    b.title = nuovo.etichetta;
    b.setAttribute('aria-label', nuovo.etichetta);
  });
  return b;
}

avvia();
