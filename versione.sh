#!/bin/bash
# Aggiorna il numero di versione di DuelDesk Web prima di ogni pubblicazione.
# GitHub Pages fa tenere i file al browser per 10 minuti: con ?v=VERSIONE su CSS e moduli JS
# (mappa degli import in index.html) il browser scarica sempre i file della stessa versione.
# Uso: bash versione.sh   (poi commit e push)
set -euo pipefail
cd "$(dirname "$0")"
V="$(date +%Y%m%d%H%M)"
python3 - "$V" <<'PY'
import pathlib, sys, json
v = sys.argv[1]
mappa = {f"./js/{f.name}": f"./js/{f.name}?v={v}" for f in sorted(pathlib.Path("js").glob("*.js"))}
blocco = "\n".join([
    "  <!-- VERSIONE:INIZIO (generato da versione.sh: non modificare a mano) -->",
    f'  <meta name="dueldesk-versione" content="{v}">',
    f'  <link rel="stylesheet" href="css/tokens.css?v={v}">',
    f'  <link rel="stylesheet" href="css/app.css?v={v}">',
    '  <script type="importmap">',
    "  " + json.dumps({"imports": mappa}, indent=2).replace("\n", "\n  "),
    "  </script>",
    f'  <script type="module" src="js/main.js?v={v}"></script>',
    "  <!-- VERSIONE:FINE -->",
])
p = pathlib.Path("index.html")
t = p.read_text()
i = t.index("  <!-- VERSIONE:INIZIO")
j = t.index("<!-- VERSIONE:FINE -->") + len("<!-- VERSIONE:FINE -->")
p.write_text(t[:i] + blocco + t[j:])
print("Versione", v)
PY
