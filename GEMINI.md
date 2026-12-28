# DuelDesk Web: regole

- Repository **pubblico**: solo codice della pagina. Mai dati della raccolta, email, percorsi personali o documenti di progetto, nemmeno in esempi, schermate e messaggi di commit.
- Sola consultazione: la pagina non scrive mai nell'archivio.
- Ogni lavoro su un ramo nuovo. Commit, push e unione a `main` solo con il sì del proprietario. `main` è ciò che va online.
- Prima di pubblicare, se cambiano i file della pagina: `bash versione.sh`. Non serve se cambiano solo file `.md`.
- Commit e risposte in italiano.

## Memoria condivisa

Claude Code e Antigravity lavorano a turno, mai contemporaneamente. La loro unica memoria comune sono i repository su GitHub: qui il codice della pagina e queste regole; nel repository privato dell'app le specifiche, lo stato dei lavori e il diario.

- Ciò che non può essere pubblico va annotato nel repository privato dell'app, senza riportarlo qui.
- All'inizio: `git status`, `git pull`, leggere queste regole e lo stato del Web nel repository privato. Se ci sono modifiche in sospeso o un lavoro a metà, non toccarli: spiegare al proprietario cosa sono e chiedere se completarli e salvarli.
- Alla fine di ogni lavoro, prima del resoconto e senza che il proprietario lo chieda: aggiornare stato, decisioni, problemi aperti, prossimi passi e diario nel repository privato e, se serve, regole e README qui, correggendo ciò che c'è già senza duplicati.
- Se una risposta lascia lavoro o decisioni non salvati, chiuderla con: «Vuoi che chiuda e salvi lo stato?». Proporlo anche quando il proprietario dice che smette o passa all'altro strumento.
- Poi commit e push secondo le regole di ciascun repository. Se serve il sì del proprietario, chiederlo subito.
- Niente di importante resta solo in chat o negli appunti privati di uno strumento.
- Mai password, chiavi o dati riservati nei file, nemmeno nel repository privato.
- Il resoconto elenca i file di contesto aggiornati e il prossimo passo.
