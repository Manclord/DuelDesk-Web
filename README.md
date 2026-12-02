# DuelDesk Web

Versione web di DuelDesk, **solo consultazione**, per sfogliare la propria collezione Yu-Gi-Oh! da qualsiasi computer (anche Windows).

- Legge l'archivio di DuelDesk dalla cartella di Google Drive sincronizzata sul computer (Google Drive per desktop): schede, immagini, statistiche e storico.
- **Nessun dato passa da un server**: la pagina è statica e i file restano fra il computer e Google Drive. Questo repository contiene solo il codice della pagina, nessun dato della collezione.
- Funziona su Chrome ed Edge (cartella ricordata) e Firefox (cartella da scegliere a ogni apertura). Da telefono non è supportata.
- Design Material 3.

Stato: in preparazione.

## Pubblicare una nuova versione

Prima di ogni commit da pubblicare: `bash versione.sh`. Aggiorna il numero di versione in `index.html` (CSS e moduli JS con `?v=…`), così il browser non usa file vecchi dalla cache di GitHub Pages (10 minuti).
