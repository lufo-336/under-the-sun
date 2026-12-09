# Avvia il portale UnderTheSun con un solo comando: database, migrazioni, dati,
# account di prova, backend e frontend. Versione per Windows PowerShell
# (fa le stesse cose di avvia-demo.sh).
#
#   powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1                 avvia (la prima volta carica il campione di giugno)
#   powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1 -Zip <file>     carica il dataset completo dallo zip del Drive
#   powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1 -DaZero         cancella il database e ricarica i dati
#   powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1 -Ferma          spegne tutto (i dati restano)
#
# Si può rilanciare quando si vuole: non carica i dati due volte.
# Guida: docs/provare-il-portale.md

param(
  [string]$Zip = "",
  [switch]$DaZero,
  [switch]$Ferma
)

# I comandi esterni (docker) si controllano con $LASTEXITCODE: con 'Stop' Windows
# PowerShell 5.1 tratterebbe come errore anche i normali messaggi di avanzamento.
$ErrorActionPreference = "Continue"

function Passo([string]$testo) { Write-Host ""; Write-Host "==> $testo" -ForegroundColor Cyan }
function Fermati([string]$testo) { Write-Host ""; Write-Host "ERRORE: $testo" -ForegroundColor Red; exit 1 }

# Prima di spostarsi nella cartella del repo, trasforma un eventuale percorso relativo dello zip in assoluto.
if ($Zip) {
  if (-not (Test-Path $Zip -PathType Leaf)) { Fermati "non trovo lo zip: $Zip" }
  $Zip = (Resolve-Path -LiteralPath $Zip).Path
}

Set-Location -Path $PSScriptRoot

# --- Docker (o Podman) ---------------------------------------------------------
if (Get-Command docker -ErrorAction SilentlyContinue) { $Docker = "docker" }
elseif (Get-Command podman -ErrorAction SilentlyContinue) { $Docker = "podman" }
else { Fermati "Docker non trovato. Installa Docker Desktop (https://www.docker.com/products/docker-desktop/) oppure usa un Codespace (docs/provare-il-portale.md)." }

& $Docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Fermati "manca '$Docker compose'. Aggiorna Docker Desktop (o installa il plugin compose)." }

# Docker Desktop può metterci un po' ad avviarsi: si aspetta fino a 2 minuti.
for ($i = 1; $i -le 60; $i++) {
  & $Docker info *> $null
  if ($LASTEXITCODE -eq 0) { break }
  if ($i -eq 1) { Write-Host "Aspetto che Docker sia pronto..." }
  if ($i -eq 60) { Fermati "Docker è installato ma non risponde: apri Docker Desktop, aspetta che sia avviato e riprova." }
  Start-Sleep -Seconds 2
}

function Compose {
  & $Docker compose @args
  if ($LASTEXITCODE -ne 0) { Fermati "il comando '$Docker compose $args' non è andato a buon fine (vedi i messaggi sopra)." }
}

if ($Ferma) {
  Passo "Spengo i container (i dati restano nel volume)"
  Compose --profile strumenti down
  exit 0
}

# --- .env ----------------------------------------------------------------------
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env" -ErrorAction Stop
  Write-Host "Creato .env da .env.example (valori di prova, va bene così)."
}

# Legge una variabile da .env (l'ultima, se ripetuta), oppure il valore predefinito.
function LeggiEnv([string]$nome, [string]$predefinito) {
  $riga = Get-Content ".env" | Where-Object { $_ -match "^$nome=" } | Select-Object -Last 1
  if ($riga) {
    $valore = ($riga -split "=", 2)[1].Trim()
    if ($valore) { return $valore }
  }
  return $predefinito
}

# --- Dataset -------------------------------------------------------------------
if ($Zip) {
  if (-not (Test-Path $Zip -PathType Leaf)) { Fermati "non trovo lo zip: $Zip" }
  Passo "Scompatto il dataset completo in data/output/"
  $uscita = Join-Path "data" "output"
  if (Test-Path $uscita) { Remove-Item $uscita -Recurse -Force -ErrorAction Stop }
  New-Item -ItemType Directory -Path $uscita -ErrorAction Stop | Out-Null
  Expand-Archive -Path $Zip -DestinationPath $uscita -Force -ErrorAction Stop
  if (-not (Test-Path (Join-Path $uscita "impianto.csv"))) { Fermati "nello zip i CSV devono stare nella cartella principale (manca impianto.csv)." }
  $DaZero = $true   # dati nuovi: si riparte da un database vuoto
}

# Se c'è il dataset completo in data/output si usa quello, altrimenti il campione nel repo.
if (Test-Path (Join-Path (Join-Path "data" "output") "impianto.csv")) {
  $env:CARTELLA_CSV = "output"
  $Dati = "dataset completo (data/output)"
} else {
  $env:CARTELLA_CSV = "esempi"
  $Dati = "campione di giugno 2026 (data/esempi)"
}

# --- Avvio ---------------------------------------------------------------------
if ($DaZero) {
  Passo "Cancello il database per ricaricare i dati da zero"
  Compose --profile strumenti down -v
}

Passo "Costruisco e avvio database, backend e frontend (la prima volta ci vogliono alcuni minuti)"
Compose up -d --build --wait backend frontend

# Solo apici singoli dentro il comando: Windows PowerShell 5.1 passa male ai programmi
# esterni gli argomenti con le virgolette doppie.
$impianti = (& $Docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -tAc ''SELECT count(*) FROM impianto''' | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { Fermati "non riesco a interrogare il database." }
if ($impianti -eq "0") {
  Passo "Carico i dati: $Dati"
  if ($env:CARTELLA_CSV -eq "output") { Write-Host "Sono circa 8,5 milioni di righe: può volerci qualche minuto." }
  Compose run --rm seed
} else {
  Passo "Dati già caricati ($impianti impianti): non li ricarico. Per ripartire da zero: -DaZero"
}

Passo "Creo gli account di prova"
# Si lancia node direttamente perché nel container le variabili arrivano da Compose e non c'è un file .env.
Compose exec -T backend node scripts/crea-utenti-prova.js

# --- Indirizzo -----------------------------------------------------------------
$porta = LeggiEnv "FRONTEND_PORT" "8080"
$password = LeggiEnv "PASSWORD_PROVA" "prova1234"
$indirizzo = "http://localhost:$porta"

Write-Host ""
Write-Host "Portale pronto: $indirizzo" -ForegroundColor Green
Write-Host "Dati: $Dati"
Write-Host ""
Write-Host "Account di prova (password: $password)"
Write-Host "  admin@example.com       admin"
Write-Host "  operatore@example.com   operatore"
Write-Host "  socio1@example.com      socio (uno per ogni socio: socio<id>@example.com)"
Write-Host ""
Write-Host "Per spegnere: powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1 -Ferma"
