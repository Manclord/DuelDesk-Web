# DuelDesk Web

Versione web di DuelDesk, **solo consultazione**, per sfogliare la propria collezione Yu-Gi-Oh! da qualsiasi computer (anche Windows) e da telefono.

- Legge l'archivio di DuelDesk da Google Drive, con l'accesso Google (sola lettura) o dalla cartella sincronizzata sul computer: schede e immagini.
- **Nessun dato passa da un server**: la pagina è statica e i file restano fra il computer e Google Drive. Questo repository contiene solo il codice della pagina, nessun dato della collezione.
- Con l'accesso Google funziona anche da telefono (da provare). Con la cartella: Chrome ed Edge la ricordano, Firefox la chiede a ogni apertura.
- Design Material 3.

Stato: consultazione della collezione disponibile (ricerca, filtri, ordinamento, scheda). Statistiche e storico non ci sono ancora.

## Pubblicare una nuova versione

Prima di ogni commit da pubblicare: `bash versione.sh`. Aggiorna il numero di versione in `index.html` (CSS e moduli JS con `?v=…`), così il browser non usa file vecchi dalla cache di GitHub Pages (10 minuti).
