#!/usr/bin/env bash
# Avvia il portale UnderTheSun con un solo comando: database, migrazioni, dati,
# account di prova, backend e frontend. Per Linux, macOS, Git Bash e Codespaces.
# Su Windows con PowerShell c'è avvia-demo.ps1, che fa le stesse cose.
#
#   bash avvia-demo.sh                 avvia (la prima volta carica il campione di giugno)
#   bash avvia-demo.sh --zip <file>    carica il dataset completo dallo zip del Drive
#   bash avvia-demo.sh --da-zero       cancella il database e ricarica i dati
#   bash avvia-demo.sh --ferma         spegne tutto (i dati restano)
#
# Si può rilanciare quando si vuole: non carica i dati due volte.
# Guida: docs/provare-il-portale.md

set -euo pipefail

ZIP=""
DA_ZERO=0
FERMA=0

uso() {
  sed -n '6,9p' "$0" | sed 's/^# \{0,1\}//'
}

passo() { printf '\n==> %s\n' "$*"; }
fermati() { printf '\nERRORE: %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --zip) [ $# -ge 2 ] || fermati "--zip vuole il percorso dello zip"; ZIP="$2"; shift 2 ;;
    --da-zero) DA_ZERO=1; shift ;;
    --ferma) FERMA=1; shift ;;
    -h|--help) uso; exit 0 ;;
    *) uso; fermati "opzione sconosciuta: $1" ;;
  esac
done

# Prima di spostarsi nella cartella del repo, trasforma un eventuale percorso relativo dello zip in assoluto.
if [ -n "$ZIP" ]; then
  [ -f "$ZIP" ] || fermati "non trovo lo zip: $ZIP"
  ZIP="$(cd "$(dirname "$ZIP")" && pwd)/$(basename "$ZIP")"
fi

cd "$(dirname "$0")"

# --- Docker (o Podman) ---------------------------------------------------------
if command -v docker >/dev/null 2>&1; then
  DOCKER=docker
elif command -v podman >/dev/null 2>&1; then
  DOCKER=podman
else
  fermati "Docker non trovato. Installa Docker Desktop (https://www.docker.com/products/docker-desktop/) oppure usa un Codespace (docs/provare-il-portale.md)."
fi
$DOCKER compose version >/dev/null 2>&1 || fermati "manca '$DOCKER compose'. Aggiorna Docker Desktop (o installa il plugin compose)."

# Docker Desktop (o il Docker del Codespace) può metterci un po' ad avviarsi: si aspetta fino a 2 minuti.
for i in $(seq 1 60); do
  $DOCKER info >/dev/null 2>&1 && break
  [ "$i" -eq 1 ] && echo "Aspetto che Docker sia pronto..."
  [ "$i" -eq 60 ] && fermati "Docker è installato ma non risponde: apri Docker Desktop, aspetta che sia avviato e riprova."
  sleep 2
done

compose() { $DOCKER compose "$@"; }

if [ "$FERMA" -eq 1 ]; then
  passo "Spengo i container (i dati restano nel volume)"
  compose --profile strumenti down
  exit 0
fi

# --- .env ----------------------------------------------------------------------
if [ ! -f .env ]; then
  cp .env.example .env
  echo "Creato .env da .env.example (valori di prova, va bene così)."
fi

# Legge una variabile da .env (l'ultima, se ripetuta), oppure il valore predefinito.
leggi_env() {
  local valore
  valore=$(grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | tr -d '\r' || true)
  printf '%s' "${valore:-$2}"
}

# --- Dataset -------------------------------------------------------------------
if [ -n "$ZIP" ]; then
  [ -f "$ZIP" ] || fermati "non trovo lo zip: $ZIP"
  passo "Scompatto il dataset completo in data/output/"
  rm -rf data/output
  mkdir -p data/output
  if command -v unzip >/dev/null 2>&1; then
    unzip -q -o "$ZIP" -d data/output
  elif command -v python3 >/dev/null 2>&1; then
    python3 -m zipfile -e "$ZIP" data/output
  else
    fermati "per scompattare lo zip serve 'unzip' o 'python3'. In alternativa scompattalo a mano in data/output/."
  fi
  [ -f data/output/impianto.csv ] || fermati "nello zip i CSV devono stare nella cartella principale (manca impianto.csv)."
  DA_ZERO=1   # dati nuovi: si riparte da un database vuoto
fi

# Se c'è il dataset completo in data/output si usa quello, altrimenti il campione nel repo.
if [ -f data/output/impianto.csv ]; then
  export CARTELLA_CSV=output
  DATI="dataset completo (data/output)"
else
  export CARTELLA_CSV=esempi
  DATI="campione di giugno 2026 (data/esempi)"
fi

# --- Avvio ---------------------------------------------------------------------
if [ "$DA_ZERO" -eq 1 ]; then
  passo "Cancello il database per ricaricare i dati da zero"
  compose --profile strumenti down -v
fi

passo "Costruisco e avvio database, backend e frontend (la prima volta ci vogliono alcuni minuti)"
compose up -d --build --wait backend frontend

IMPIANTI=$(compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT count(*) FROM impianto"' | tr -d '[:space:]')
if [ "$IMPIANTI" = "0" ]; then
  passo "Carico i dati: $DATI"
  [ "$CARTELLA_CSV" = "output" ] && echo "Sono circa 8,5 milioni di righe: può volerci qualche minuto."
  compose run --rm seed
else
  passo "Dati già caricati ($IMPIANTI impianti): non li ricarico. Per ripartire da zero: --da-zero"
fi

passo "Creo gli account di prova"
# Si lancia node direttamente perché nel container le variabili arrivano da Compose e non c'è un file .env.
compose exec -T backend node scripts/crea-utenti-prova.js

# --- Indirizzo -----------------------------------------------------------------
PORTA=$(leggi_env FRONTEND_PORT 8080)
PASSWORD=$(leggi_env PASSWORD_PROVA prova1234)
if [ -n "${CODESPACE_NAME:-}" ] && [ -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]; then
  INDIRIZZO="https://${CODESPACE_NAME}-${PORTA}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
else
  INDIRIZZO="http://localhost:${PORTA}"
fi

cat <<FINE

Portale pronto: ${INDIRIZZO}
Dati: ${DATI}

Account di prova (password: ${PASSWORD})
  admin@example.com       admin
  operatore@example.com   operatore
  socio1@example.com      socio (uno per ogni socio: socio<id>@example.com)

Per spegnere: bash avvia-demo.sh --ferma
FINE
