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
import { FILTRI, ORDINAMENTI, valoriFiltro, filtra, filtriAttivi, edizioneBreve } from './filtri.js';

const app = document.getElementById('app');
const VERSIONE = document.querySelector('meta[name="dueldesk-versione"]')?.content ?? '';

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
    VERSIONE ? el('p', { class: 'body-small testo-variante versione' }, `Versione ${VERSIONE}`) : null,
  ));
}

// --- Collezione -------------------------------------------------------------

let osservatore = null;

const CHIAVE_VISTA = 'dueldesk-vista';
function layoutRicordato() {
  try { const v = localStorage.getItem(CHIAVE_VISTA); return v === 'elenco' || v === 'griglia' ? v : 'griglia'; } catch { return 'griglia'; }
}

stato.vista = { testo: '', filtri: {}, ordine: 'codice', inverso: false, layout: layoutRicordato() };

function mostraCollezione() {
  const a = stato.archivio;
  const t = a.totali;
  const daDrive = a.sorgente instanceof SorgenteDrive;

  const barra = el('header', { class: 'top-app-bar' },
    el('img', { class: 'logo-piccolo', src: 'img/icona-32.png', alt: '', width: 32, height: 32 }),
    el('div', { class: 'titoli' },
      el('h1', { class: 'title-large', title: VERSIONE ? `DuelDesk Web, versione ${VERSIONE}` : null }, 'DuelDesk'),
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

  const contenuto = el('section', { class: 'pannello-elenco', id: 'pannello-elenco' },
    riepilogo, avvisi, barraStrumenti(),
    el('div', { class: 'riga-pillole', id: 'pillole' }),
    el('div', { id: 'risultati' }));
  const dettaglio = el('aside', { class: 'pannello-dettaglio', id: 'dettaglio', 'aria-label': 'Scheda della carta' });

  app.replaceChildren(el('div', { class: 'layout' }, barra, el('main', { class: 'corpo' }, contenuto, dettaglio)));

  disegnaRisultati();
  disegnaDettaglio();
}

// --- Barra degli strumenti: ricerca, filtri, ordinamento, vista ---------------

let attesaRicerca = 0;

function barraStrumenti() {
  const v = stato.vista;

  const campo = el('input', {
    type: 'search', class: 'campo-ricerca', placeholder: 'Cerca nome, codice, rarità, testo, note…',
    'aria-label': 'Cerca nella collezione', value: v.testo, autocomplete: 'off', spellcheck: 'false',
  });
  const cancella = el('button', {
    class: 'icon-button piccolo', type: 'button', title: 'Cancella la ricerca', 'aria-label': 'Cancella la ricerca',
    hidden: !v.testo,
    onclick: () => { campo.value = ''; v.testo = ''; cancella.hidden = true; campo.focus(); disegnaRisultati(); },
  }, icona('close'));
  campo.addEventListener('input', () => {
    cancella.hidden = !campo.value;
    clearTimeout(attesaRicerca);
    attesaRicerca = setTimeout(() => { v.testo = campo.value; disegnaRisultati(); }, 120);
  });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Escape' && campo.value) { e.stopPropagation(); cancella.click(); } });

  const ricerca = el('label', { class: 'search-bar' }, icona('search'), campo, cancella);

  const filtri = el('button', { class: 'tonal-button', type: 'button', id: 'pulsante-filtri', onclick: apriFiltri },
    icona('filter_list'), el('span', { class: 'testo-filtri' }, 'Filtri'));

  const menuOrdina = el('div', { class: 'menu', id: 'menu-ordina', popover: 'auto', role: 'menu' });
  const ordina = el('button', {
    class: 'tonal-button', type: 'button', popovertarget: 'menu-ordina', 'aria-haspopup': 'menu', id: 'pulsante-ordina',
  }, icona('sort'), el('span', {}, 'Ordina'));
  menuOrdina.addEventListener('beforetoggle', (e) => {
    if (e.newState !== 'open') return;
    disegnaMenuOrdina(menuOrdina);
    const r = ordina.getBoundingClientRect();
    menuOrdina.style.top = `${r.bottom + 4}px`;
    menuOrdina.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 240))}px`;
  });

  const segmenti = el('div', { class: 'segmented', role: 'group', 'aria-label': 'Vista' },
    ['elenco', 'griglia'].map((id) => el('button', {
      type: 'button', class: 'segmento', dataset: { layout: id },
      'aria-pressed': String(v.layout === id), title: id === 'elenco' ? 'Elenco' : 'Griglia di immagini',
      onclick: () => cambiaLayout(id),
    }, icona(v.layout === id ? 'check' : id === 'elenco' ? 'view_list' : 'grid_view'),
    el('span', { class: 'etichetta-segmento' }, id === 'elenco' ? 'Elenco' : 'Griglia'))));

  return el('div', { class: 'barra-strumenti' }, ricerca,
    el('div', { class: 'gruppo-strumenti' }, filtri, ordina, menuOrdina, segmenti));
}

function cambiaLayout(id) {
  stato.vista.layout = id;
  try { localStorage.setItem(CHIAVE_VISTA, id); } catch { /* facoltativo */ }
  for (const b of app.querySelectorAll('.segmento')) {
    const on = b.dataset.layout === id;
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.icona').textContent = on ? 'check' : b.dataset.layout === 'elenco' ? 'view_list' : 'grid_view';
  }
  disegnaRisultati();
  app.querySelector('.voce-collezione[aria-current="true"]')?.scrollIntoView({ block: 'center' });
}

function disegnaMenuOrdina(menu) {
  const v = stato.vista;
  menu.replaceChildren(...ORDINAMENTI.map((o) => el('button', {
    type: 'button', class: 'voce-menu', role: 'menuitemradio', 'aria-checked': String(v.ordine === o.id),
    onclick: () => { v.ordine = o.id; v.inverso = false; menu.hidePopover(); disegnaRisultati(); },
  }, icona(v.ordine === o.id ? 'check' : ''), o.etichetta)));
}

function impostaOrdine(id) {
  const v = stato.vista;
  if (v.ordine === id) v.inverso = !v.inverso;
  else { v.ordine = id; v.inverso = false; }
  disegnaRisultati();
}

// --- Finestra dei filtri ---------------------------------------------------------

function apriFiltri() {
  const a = stato.archivio;
  const v = stato.vista;
  const campi = FILTRI.map((f) => {
    const valori = valoriFiltro(f, a);
    const sel = el('select', {
      class: 'select', id: `filtro-${f.id}`, disabled: valori.length === 0,
      onchange: (e) => {
        const i = e.target.selectedIndex;
        if (i <= 0) delete v.filtri[f.id]; else v.filtri[f.id] = valori[i - 1];
        disegnaRisultati();
      },
    },
    el('option', { value: '' }, f.tutti),
    valori.map((x) => el('option', { value: String(x), selected: v.filtri[f.id] === x }, f.nome(x, a) || '—')));
    return el('div', { class: 'campo' }, el('label', { class: 'label-large', for: `filtro-${f.id}` }, f.etichetta), sel);
  });

  const dialogo = el('dialog', { class: 'dialogo', 'aria-labelledby': 'titolo-filtri' },
    el('form', { method: 'dialog', class: 'contenuto-dialogo' },
      el('h2', { class: 'headline-small', id: 'titolo-filtri' }, 'Filtri'),
      el('p', { class: 'body-medium testo-variante' }, 'Solo i valori presenti nella collezione. Attributi e tipi valgono per tutte le lingue (es. DARK = OSCURITÀ = 闇).'),
      el('div', { class: 'griglia-campi' }, campi),
      el('div', { class: 'azioni-dialogo' },
        el('button', {
          class: 'text-button', type: 'button',
          onclick: () => { v.filtri = {}; for (const s of dialogo.querySelectorAll('select')) s.selectedIndex = 0; disegnaRisultati(); },
        }, 'Azzera filtri'),
        el('button', { class: 'filled-button', type: 'submit' }, 'Fatto'))));
  dialogo.addEventListener('close', () => { dialogo.remove(); document.getElementById('pulsante-filtri')?.focus(); });
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });
  document.body.append(dialogo);
  dialogo.showModal();
}

// --- Risultati: pillole, elenco o griglia ------------------------------------------

function disegnaRisultati() {
  const a = stato.archivio;
  const v = stato.vista;
  const box = document.getElementById('risultati');
  if (!box) return;
  const elenco = filtra(a, v);
  const pillole = filtriAttivi(a, v);

  // Pulsante Filtri con il numero dei filtri attivi
  const pf = document.getElementById('pulsante-filtri');
  if (pf) {
    pf.classList.toggle('attivo', pillole.length > 0);
    pf.querySelector('.testo-filtri').textContent = pillole.length ? `Filtri (${pillole.length})` : 'Filtri';
  }

  const riga = document.getElementById('pillole');
  const filtrato = pillole.length > 0 || v.testo.trim() !== '';
  riga.replaceChildren(
    ...pillole.map((c) => el('button', {
      class: 'input-chip', type: 'button', title: 'Togli il filtro', 'aria-label': `Togli il filtro ${c.testo}`,
      onclick: () => { delete v.filtri[c.id]; disegnaRisultati(); },
    }, el('span', {}, c.testo), icona('close'))),
    filtrato ? el('span', { class: 'conteggio body-medium testo-variante' }, plurale(elenco.length, 'trovata', 'trovate')) : null,
  );
  riga.hidden = !filtrato;

  if (!elenco.length) {
    box.replaceChildren(el('div', { class: 'vuoto' },
      icona('search_off', { class: 'icona grande' }),
      el('p', { class: 'title-medium' }, 'Nessuna carta trovata'),
      el('button', { class: 'text-button', type: 'button', onclick: azzeraTutto }, 'Azzera ricerca e filtri')));
    return;
  }

  box.replaceChildren(v.layout === 'elenco' ? tabella(elenco) : el('ul', { class: 'griglia', 'aria-label': 'Carte della collezione' },
    elenco.map((p) => el('li', {}, tessera(p)))));

  osservatore?.disconnect();
  osservatore = new IntersectionObserver((voci) => {
    for (const x of voci) {
      if (!x.isIntersecting) continue;
      osservatore.unobserve(x.target);
      caricaImmagine(x.target);
    }
  }, { rootMargin: '400px' });
  for (const img of box.querySelectorAll('img[data-chiave]')) osservatore.observe(img);
}

function azzeraTutto() {
  stato.vista.testo = '';
  stato.vista.filtri = {};
  const campo = app.querySelector('.campo-ricerca');
  if (campo) { campo.value = ''; campo.dispatchEvent(new Event('input')); }
  disegnaRisultati();
}

function tessera(p) {
  return el('button', {
    class: 'tessera voce-collezione', type: 'button', dataset: { chiave: p.key },
    'aria-label': `${p.name}, ${rigaCodice(p)}${p.quantity > 1 ? `, ${p.quantity} copie` : ''}`,
    'aria-current': String(stato.selezione === p.key),
    onclick: () => seleziona(p.key),
  },
  el('div', { class: 'immagine-carta' },
    el('img', { alt: '', dataset: { chiave: p.key }, decoding: 'async' }),
    p.quantity > 1 ? el('span', { class: 'badge-quantita' }, `×${p.quantity}`) : null),
  el('span', { class: 'nome-carta title-small' }, p.name),
  el('span', { class: 'codice-carta label-small' }, rigaCodice(p)));
}

const COLONNE = [
  { id: null, titolo: '', classe: 'col-immagine' },
  { id: 'nome', titolo: 'Nome', classe: 'col-nome' },
  { id: 'codice', titolo: 'Codice', classe: 'col-codice' },
  { id: 'rarita', titolo: 'Rarità', classe: 'col-rarita' },
  { id: null, titolo: 'Ed.', classe: 'col-edizione' },
  { id: 'quantita', titolo: 'Q.tà', classe: 'col-quantita' },
];

function tabella(elenco) {
  const v = stato.vista;
  const intestazione = el('tr', {}, COLONNE.map((c) => {
    if (!c.id) return el('th', { class: c.classe, scope: 'col' }, c.titolo);
    const attivo = v.ordine === c.id;
    // Quantità e Data partono dal valore più alto: la direzione vera è discendente XOR inverso.
    const giu = Boolean(ORDINAMENTI.find((o) => o.id === c.id)?.discendente) !== v.inverso;
    return el('th', { class: c.classe, scope: 'col', 'aria-sort': attivo ? (giu ? 'descending' : 'ascending') : 'none' },
      el('button', { type: 'button', class: 'ordina-colonna', onclick: () => impostaOrdine(c.id) },
        c.titolo, icona(attivo ? (giu ? 'arrow_downward' : 'arrow_upward') : 'unfold_more')));
  }));

  const righe = elenco.map((p) => {
    const tr = el('tr', {
      class: 'voce-collezione', tabindex: '0', dataset: { chiave: p.key },
      'aria-current': String(stato.selezione === p.key),
      onclick: () => seleziona(p.key),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seleziona(p.key); } },
    },
    el('td', { class: 'col-immagine' }, el('div', { class: 'immagine-carta mini' }, el('img', { alt: '', dataset: { chiave: p.key }, decoding: 'async' }))),
    el('td', { class: 'col-nome' },
      el('span', { class: 'nome-riga' }, p.name),
      el('span', { class: 'sotto-nome label-small mono testo-variante' }, rigaCodice(p))),
    el('td', { class: 'col-codice mono' }, p.code),
    el('td', { class: 'col-rarita' }, p.rarity),
    el('td', { class: 'col-edizione' + (p.edition ? '' : ' testo-variante') }, edizioneBreve(p.edition)),
    el('td', { class: 'col-quantita' }, String(p.quantity)));
    return tr;
  });

  return el('table', { class: 'tabella', 'aria-label': 'Carte della collezione' },
    el('thead', {}, intestazione), el('tbody', {}, righe));
}

async function caricaImmagine(img) {
  const p = stato.archivio.perChiave.get(img.dataset.chiave);
  const url = p ? await stato.archivio.immagine(p) : null;
  if (url) { img.src = url; img.closest('.immagine-carta')?.classList.add('caricata'); }
  else img.closest('.immagine-carta')?.classList.add('mancante');
}

function segnaSelezione() {
  for (const n of app.querySelectorAll('.voce-collezione')) n.setAttribute('aria-current', String(n.dataset.chiave === stato.selezione));
}

function seleziona(chiave) {
  const prima = stato.selezione;
  stato.selezione = chiave;
  segnaSelezione();
  if (!espansa() && !prima) history.pushState({ scheda: chiave }, '');
  disegnaDettaglio();
}

function chiudiDettaglio() {
  if (!espansa() && history.state?.scheda) { history.back(); return; }
  stato.selezione = null;
  segnaSelezione();
  disegnaDettaglio();
}

addEventListener('popstate', () => {
  if (stato.selezione) {
    stato.selezione = null;
    segnaSelezione();
    disegnaDettaglio();
  }
});

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stato.selezione && !espansa() && !document.querySelector('dialog[open]')) chiudiDettaglio();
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
