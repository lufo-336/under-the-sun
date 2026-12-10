"""Misura il prompt LLM del backend sulle segnalazioni del dataset, con lo stesso modello del portale.

Lo script rifà in Python quello che fa il backend quando classifica una segnalazione
(backend/src/servizi/llm/classifica.js, maschera.js e client.js):
- stesso prompt: backend/prompts/classifica-segnalazione.txt, con gli stessi segnaposto;
- stesso messaggio: testo con i dati personali mascherati, tra <segnalazione> e </segnalazione>;
- stessa richiesta: temperature 0, max_tokens 100, risposta JSON, reasoning_effort dal .env;
- stessa validazione della risposta;
- una sola richiesta per segnalazione: una risposta sbagliata non si riprova.
Così l'accuratezza misurata qui è quella che avrà il portale.

Comandi (dalla cartella data/ del repo):
    python batch/classifica_llm.py anteprima  --id 4
    python batch/classifica_llm.py classifica --set sviluppo [--limite N]
    python batch/classifica_llm.py valuta     --set sviluppo [--limite N]
    python batch/classifica_llm.py sintesi
    python batch/classifica_llm.py modelli

Fornitore predefinito: quello del backend, dal file .env del repo (LLM_BASE_URL, LLM_MODEL,
LLM_API_KEY, LLM_REASONING_EFFORT; oggi Gemini). Con --fornitore openrouter usa invece
OPENROUTER_API_KEY e un modello gratuito di OpenRouter. Lo script non stampa mai la chiave.

Regole del progetto (docs/llm.md e GUIDA-DATASET.md):
- il prompt si migliora guardando SOLO il set di sviluppo;
- gli esempi del prompt si prendono solo dal set di sviluppo, e non contano nella misura;
- il set di test si classifica e si valuta una volta sola, alla fine, con --conferma-test.

I risultati vanno in data/output/llm/ (escluso da Git). I file del dataset non si toccano.
Solo libreria standard di Python 3.11 o più recente.
"""

import argparse
import csv
import hashlib
import http.client
import json
import math
import os
import re
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

QUI = Path(__file__).resolve().parent  # data/batch
CARTELLA_DATA = QUI.parent  # data
RADICE_REPO = CARTELLA_DATA.parent
PROMPT_BACKEND = RADICE_REPO / "backend" / "prompts" / "classifica-segnalazione.txt"
PROMPT_SINTESI = QUI / "prompt" / "sintesi_sistema.md"

# Tabelle di riferimento del database (migrazione 20261124090000_design_relazionale.sql), nell'ordine
# in cui il backend le mette nel prompt: categorie per codice, urgenze dalla più urgente.
CATEGORIE = [
    ("adesione_recesso", "Ingresso o uscita dalla comunità"),
    ("bolletta_pagamenti", "Bollette e pagamenti"),
    ("guasto_impianto", "Guasto o calo di produzione di un impianto"),
    ("incentivi_ripartizione", "Incentivi e ripartizione tra i soci"),
    ("informazioni", "Richiesta di informazioni"),
    ("reclamo", "Reclamo"),
]
URGENZE = [("alta", "Da gestire subito"), ("media", "Da gestire a breve"), ("bassa", "Può attendere")]
CODICI_CATEGORIA = [c for c, _ in CATEGORIE]
CODICI_URGENZA = [u for u, _ in URGENZE]

MAX_TOKENS = 100  # come classifica.js
RAGIONAMENTO_AMMESSO = ["none", "minimal", "low", "medium", "high"]  # come config.js

FORNITORI = {
    "backend": {"nome": "LLM del backend", "url_env": "LLM_BASE_URL",
                "url": "https://generativelanguage.googleapis.com/v1beta/openai",
                "chiave_env": "LLM_API_KEY", "modello_env": "LLM_MODEL", "modello": "gemini-3.5-flash-lite",
                "max_richieste": 100},
    "openrouter": {"nome": "OpenRouter", "url_env": "OPENROUTER_BASE_URL", "url": "https://openrouter.ai/api/v1",
                   "chiave_env": "OPENROUTER_API_KEY", "modello_env": "OPENROUTER_MODEL", "modello": "",
                   "max_richieste": 45},
}

COLONNE = {
    "impianto": ["id", "nome", "comune", "lat", "lon", "kwp", "inclinazione_gradi", "azimut_gradi",
                 "data_attivazione"],
    "socio": ["id", "nome", "tipo", "comune", "data_adesione"],
    "segnalazione": ["id", "socio_id", "impianto_id", "impianto_id_llm", "ts", "canale", "testo",
                     "categoria_llm", "urgenza_llm", "categoria", "urgenza", "stato"],
    "segnalazione_etichette": ["segnalazione_id", "categoria_vera", "urgenza_vera", "impianto_id_vero", "set"],
    "segnalazione_etichette_sviluppo": ["segnalazione_id", "categoria_vera", "urgenza_vera",
                                        "impianto_id_vero", "set"],
    "verbale": ["id", "data_assemblea", "testo", "sintesi"],
}
COLONNE_RISULTATO = ["segnalazione_id", "categoria_llm", "urgenza_llm", "impianto_id_llm", "esito",
                     "motivo_fine", "durata_ms", "tentativi", "modello_risposta", "prompt_hash", "ts_risposta"]
COLONNE_SINTESI = ["verbale_id", "sintesi", "modello_risposta", "prompt_hash", "ts_risposta"]

# ok: risposta valida. risposta_non_valida / troncata: il portale salverebbe la segnalazione senza
# classificazione. errore: rete, tempo scaduto o server giù dopo tutti i tentativi (si riprova rilanciando).
ESITI_DEFINITIVI = ("ok", "risposta_non_valida", "troncata")
TENTATIVI_TRASPORTO = 3
ATTESA_LIMITE_PREDEFINITA_S = 30  # come recupero.js
ATTESA_LIMITE_MAX_S = 120
ERRORI_DI_FILA_MAX = 5
LIMITE_GIORNALIERO_OPENROUTER = 50  # senza credito; 1.000 con 10 $ di credito


class Errore(Exception):
    """Errore da spiegare all'utente, senza traccia."""


class QuotaFinita(Exception):
    """Limite di richieste raggiunto: si salva e si riprende più tardi."""


# ---------------------------------------------------------------- copia di maschera.js e classifica.js
# Le espressioni regolari sono quelle del backend. In JavaScript \w, \d e \b valgono solo per i
# caratteri ASCII (qui re.ASCII), mentre \s comprende anche gli spazi Unicode (qui _SPAZI).

_SPAZI = r"\s   -     　﻿"
_S = f"[{_SPAZI}]"
_A = re.ASCII
SPAZI_JS = ("\t\n\v\f\r   " + "".join(map(chr, range(0x2000, 0x200B)))
            + "    　﻿")

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", _A)
IBAN = re.compile(rf"\b[A-Z]{{2}}\d{{2}}(?:{_S}?[A-Z0-9]{{4}}){{4,7}}(?:{_S}?[A-Z0-9]{{1,3}})?\b", _A | re.I)
POD = re.compile(r"\bIT\d{3}E\d{8}\b", _A | re.I)
CODICE_FISCALE = re.compile(r"\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b", _A | re.I)
TELEFONO = re.compile(
    rf"(?<![\w.,/+-])(?:(?:\+|00)39[{_SPAZI}.-]?)?\d{{2,4}}(?:[{_SPAZI}./-]?\d{{2,4}}){{1,3}}(?!\w)", _A)
DATA_ISO = re.compile(r"\d{4}-\d{2}-\d{2}", _A)
DATA_BREVE = re.compile(r"\d{1,2}[./-]\d{1,2}[./-]\d{2,4}", _A)
NON_CIFRA = re.compile(r"\D", _A)

TAG = re.compile(rf"</?{_S}*segnalazione{_S}*>", _A | re.I)
SEGNAPOSTO = re.compile(r"\{\{(CATEGORIE|URGENZE|IMPIANTI|COMUNE_SOCIO)\}\}")
RECINTO = re.compile(rf"```(?:json)?{_S}*([\s\S]*?)```", _A | re.I)
SOLO_NUMERO = re.compile(rf"{_S}*\d+{_S}*", _A)


def js_trim(testo):
    return testo.strip(SPAZI_JS)


def _telefono(trovato):
    testo = trovato.group(0)
    cifre = NON_CIFRA.sub("", testo)
    if len(cifre) < 8 or len(cifre) > 13:
        return testo
    if DATA_ISO.fullmatch(testo) or DATA_BREVE.fullmatch(testo):
        return testo
    return "[TELEFONO]"


def maschera_dati_personali(testo):
    """Come mascheraDatiPersonali() di maschera.js."""
    t = "" if testo is None else str(testo)
    t = EMAIL.sub("[EMAIL]", t)
    t = IBAN.sub("[IBAN]", t)
    t = POD.sub("[POD]", t)
    t = CODICE_FISCALE.sub("[CF]", t)
    return TELEFONO.sub(_telefono, t)


def righe_impianti(impianti):
    righe = [f"- {r['id']}: {r['nome']} ({r['comune']})" for r in sorted(impianti, key=lambda r: int(r["id"]))]
    return "\n".join(righe) if righe else "(nessun impianto)"


def costruisci_messaggi(modello_prompt, testo, impianti, comune_socio):
    """Come costruisciMessaggi() di classifica.js: (messaggio system, messaggio user)."""
    valori = {
        "CATEGORIE": "\n".join(f"- {c}: {d}" for c, d in CATEGORIE),
        "URGENZE": "\n".join(f"- {u}: {d}" for u, d in URGENZE),
        "IMPIANTI": righe_impianti(impianti),
        "COMUNE_SOCIO": str(comune_socio) if comune_socio else "non noto",
    }
    # Una sola passata: un valore inserito non viene mai rielaborato come segnaposto.
    system = SEGNAPOSTO.sub(lambda m: valori[m.group(1)], modello_prompt)
    pulito, precedente = maschera_dati_personali(testo), None
    while precedente != pulito:  # '<segnal<segnalazione>azione>' ricostruirebbe il tag
        precedente, pulito = pulito, TAG.sub("", pulito)
    return system, f"<segnalazione>\n{js_trim(pulito)}\n</segnalazione>"


def _rifiuta_costante(nome):
    raise ValueError(nome)  # NaN e Infinity non sono JSON valido per JavaScript


def _codice(valore, ammessi):
    if not isinstance(valore, str):
        return None
    codice = js_trim(valore).lower()
    return codice if codice in ammessi else None


def _impianto(valore, ids_impianti):
    numero = None
    if isinstance(valore, bool):
        numero = None  # in Python True è un int: in JavaScript no
    elif isinstance(valore, int):
        numero = valore
    elif isinstance(valore, float) and valore.is_integer():
        numero = int(valore)  # JSON.parse legge 3.0 come 3
    elif isinstance(valore, str) and SOLO_NUMERO.fullmatch(valore):
        numero = int(valore)
    return numero if numero in ids_impianti else None


def leggi_risposta(grezza, ids_impianti):
    """Come leggiRisposta() di classifica.js: (categoria, urgenza, impianto_id o None) oppure None.

    Categoria e urgenza: tutto o niente. Un impianto non valido diventa None senza scartare il resto."""
    if not isinstance(grezza, str):
        return None
    testo = js_trim(grezza)
    recinto = RECINTO.search(testo)
    try:
        dati = json.loads(js_trim(recinto.group(1) if recinto else testo), parse_constant=_rifiuta_costante)
    except ValueError:
        return None
    if not isinstance(dati, dict):
        return None
    categoria = _codice(dati.get("categoria"), CODICI_CATEGORIA)
    urgenza = _codice(dati.get("urgenza"), CODICI_URGENZA)
    if categoria is None or urgenza is None:
        return None
    return categoria, urgenza, _impianto(dati.get("impianto_id"), ids_impianti)


# ---------------------------------------------------------------- utilità

def adesso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def slug(testo):
    return re.sub(r"[^a-z0-9]+", "-", testo.lower()).strip("-")


def carica_env():
    """Legge KEY=VALORE dai file .env del repo, senza sovrascrivere l'ambiente."""
    for percorso in (RADICE_REPO / ".env", CARTELLA_DATA / ".env"):
        if not percorso.exists():
            continue
        for riga in percorso.read_text(encoding="utf-8").splitlines():
            riga = riga.strip()
            if not riga or riga.startswith("#") or "=" not in riga:
                continue
            chiave, valore = riga.split("=", 1)
            os.environ.setdefault(chiave.strip(), valore.strip().strip('"').strip("'"))


def numero_env(nome, predefinito, minimo_escluso=True):
    grezzo = os.environ.get(nome, "").strip()
    if not grezzo:
        return predefinito
    try:
        numero = float(grezzo)
    except ValueError:
        numero = float("nan")
    if not math.isfinite(numero) or numero < 0 or (minimo_escluso and numero == 0):
        raise Errore(f"La variabile {nome} deve essere un numero maggiore di 0 (ora vale {grezzo!r}).")
    return numero


def leggi_csv(cartella, nome):
    percorso = Path(cartella) / f"{nome}.csv"
    if not percorso.exists() and nome == "segnalazione_etichette":
        raise Errore("Mancano le etichette del set di test (segnalazione_etichette.csv): non sono nello zip "
                     "apposta. Chiedile a Francesco solo per la misura finale, con il prompt definitivo.")
    if not percorso.exists():
        raise Errore(f"Manca {percorso}. Scompatta lo zip del dataset completo in data/output/ "
                     "oppure indica la cartella con --dati.")
    with open(percorso, newline="", encoding="utf-8") as f:
        lettore = csv.DictReader(f)
        if lettore.fieldnames != COLONNE[nome]:
            raise Errore(f"{percorso.name}: intestazioni {lettore.fieldnames}, attese {COLONNE[nome]}. "
                         "Forse è la cartella di una versione vecchia del dataset.")
        return list(lettore)


def leggi_risultati(percorso, colonne):
    if not percorso.exists():
        return []
    with open(percorso, newline="", encoding="utf-8") as f:
        lettore = csv.DictReader(f)
        if lettore.fieldnames != colonne:
            raise Errore(f"{percorso.name}: intestazioni inattese, il file non è di questa versione dello script.")
        return list(lettore)


def aggiungi_righe(percorso, colonne, righe):
    nuovo = not percorso.exists()
    percorso.parent.mkdir(parents=True, exist_ok=True)
    with open(percorso, "a", newline="", encoding="utf-8") as f:
        scrittore = csv.DictWriter(f, fieldnames=colonne, lineterminator="\n")
        if nuovo:
            scrittore.writeheader()
        scrittore.writerows(righe)


# ---------------------------------------------------------------- fornitore e trasporto

def configura(args, serve_chiave, serve_modello=True):
    f = FORNITORI[args.fornitore]
    modello = (getattr(args, "modello", None) or os.environ.get(f["modello_env"], "").strip()
               or f["modello"])
    if serve_modello and not modello:
        raise Errore("Indica il modello con --modello (o OPENROUTER_MODEL nel .env). "
                     "Per l'elenco: python batch/classifica_llm.py modelli --fornitore openrouter")
    ragionamento = ""
    if args.fornitore == "backend":
        # Come config.js: vuoto o assente = parametro non inviato.
        ragionamento = os.environ.get("LLM_REASONING_EFFORT", "").strip()
        if ragionamento and ragionamento not in RAGIONAMENTO_AMMESSO:
            raise Errore(f"LLM_REASONING_EFFORT non valido ({ragionamento}): ammessi "
                         f"{', '.join(RAGIONAMENTO_AMMESSO)} o vuoto.")
    chiave = os.environ.get(f["chiave_env"], "").strip()
    if serve_chiave and not chiave:
        if args.fornitore == "backend":
            raise Errore("Manca LLM_API_KEY. Crea una chiave gratuita su aistudio.google.com (Get API key) e "
                         "aggiungi la riga LLM_API_KEY=... al file .env nella radice del repo (è escluso da Git). "
                         "LLM_PROVIDER può restare 'finto': lo script usa la chiave lo stesso.")
        raise Errore("Manca OPENROUTER_API_KEY. Aggiungi la riga OPENROUTER_API_KEY=... al file .env "
                     "nella radice del repo (è escluso da Git).")
    if args.fornitore == "backend":
        pausa = numero_env("LLM_BATCH_PAUSA_MS", 1200, minimo_escluso=False) / 1000
    else:
        pausa = numero_env("OPENROUTER_PAUSA_S", 3.2, minimo_escluso=False)  # 20 richieste al minuto
    return {
        "fornitore": args.fornitore, "nome": f["nome"], "modello": modello, "ragionamento": ragionamento,
        "url": (os.environ.get(f["url_env"], "").strip() or f["url"]).rstrip("/"), "chiave": chiave,
        "pausa": pausa, "timeout": numero_env("LLM_BATCH_TIMEOUT_MS", 20000) / 1000,
        "attesa_errore": numero_env("CLASSIFICA_ATTESA_ERRORE_S", 5, minimo_escluso=False),
        "max_richieste": getattr(args, "max_richieste", None) or f["max_richieste"],
    }


def http_json(metodo, url, corpo=None, chiave=None, timeout=60):
    """(stato HTTP o 0 se la richiesta non è arrivata, intestazioni, corpo JSON, durata in ms)."""
    intestazioni = {"Content-Type": "application/json", "User-Agent": "under-the-sun-batch"}
    if chiave:
        intestazioni["Authorization"] = f"Bearer {chiave}"
    dati = json.dumps(corpo).encode("utf-8") if corpo is not None else None
    richiesta = urllib.request.Request(url, data=dati, headers=intestazioni, method=metodo)
    inizio = time.monotonic()
    try:
        with urllib.request.urlopen(richiesta, timeout=timeout) as risposta:
            stato, testa, grezzo = risposta.status, risposta.headers, risposta.read()
    except urllib.error.HTTPError as e:
        stato, testa = e.code, e.headers
        try:
            grezzo = e.read()
        except (http.client.HTTPException, OSError):  # connessione caduta mentre arriva l'errore
            grezzo = b""
    except (urllib.error.URLError, http.client.HTTPException, OSError) as e:
        motivo = getattr(e, "reason", e)
        testo = "tempo scaduto" if isinstance(motivo, TimeoutError) else f"connessione non riuscita ({motivo})"
        return 0, {}, {"error": {"message": testo}}, round((time.monotonic() - inizio) * 1000)
    durata = round((time.monotonic() - inizio) * 1000)
    try:
        contenuto = json.loads(grezzo.decode("utf-8") or "{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        contenuto = {"error": {"message": grezzo[:300].decode("utf-8", "replace")}}
    if isinstance(contenuto, list) and contenuto and isinstance(contenuto[0], dict):
        contenuto = contenuto[0]  # Gemini a volte manda gli errori dentro una lista
    return stato, testa, contenuto if isinstance(contenuto, dict) else {}, durata


def messaggio_errore(dati):
    errore = dati.get("error")
    if isinstance(errore, dict):
        return str(errore.get("message") or "")[:300]
    return str(errore or "")[:300]


def attesa_limite(testa, dati):
    """Secondi chiesti dal fornitore dopo un 429: Retry-After, oppure retryDelay di Google."""
    valore = testa.get("Retry-After") if hasattr(testa, "get") else None
    try:
        if valore is not None and str(valore).strip():
            return float(valore)
    except ValueError:
        pass
    trovato = re.search(r'"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"', json.dumps(dati))
    return float(trovato.group(1)) if trovato else ATTESA_LIMITE_PREDEFINITA_S


class Contatore:
    """Richieste fatte oggi (giorno UTC) per fornitore, salvate su disco."""

    def __init__(self, cartella, fornitore):
        self.percorso = Path(cartella) / f"richieste_{fornitore}_{datetime.now(timezone.utc):%Y-%m-%d}.txt"
        self.oggi = int(self.percorso.read_text()) if self.percorso.exists() else 0

    def aggiungi(self):
        self.oggi += 1
        self.percorso.parent.mkdir(parents=True, exist_ok=True)
        self.percorso.write_text(str(self.oggi))


class Client:
    def __init__(self, cfg, contatore):
        self.cfg, self.contatore = cfg, contatore
        self.fatte, self.ultima = 0, 0.0

    def chiedi(self, system, user, max_tokens, json_mode):
        """Una domanda al modello. Riprova solo i problemi di trasporto (rete, tempo scaduto, 5xx, 429).

        Restituisce un dizionario con contenuto, motivo_fine, modello, durata_ms e tentativi,
        oppure con la chiave errore se tutti i tentativi sono falliti."""
        corpo = {"model": self.cfg["modello"],
                 "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                 "temperature": 0, "max_tokens": max_tokens}
        if json_mode:
            corpo["response_format"] = {"type": "json_object"}
        if self.cfg["ragionamento"]:
            corpo["reasoning_effort"] = self.cfg["ragionamento"]

        ultimo = ""
        for tentativo in range(1, TENTATIVI_TRASPORTO + 1):
            if self.fatte >= self.cfg["max_richieste"]:
                raise QuotaFinita(f"raggiunto il limite di {self.cfg['max_richieste']} richieste (--max-richieste)")
            attesa = self.cfg["pausa"] - (time.monotonic() - self.ultima)
            if attesa > 0:
                time.sleep(attesa)
            stato, testa, dati, durata = http_json("POST", f"{self.cfg['url']}/chat/completions", corpo,
                                                   self.cfg["chiave"], self.cfg["timeout"])
            self.ultima = time.monotonic()
            self.fatte += 1
            self.contatore.aggiungi()
            ultimo = messaggio_errore(dati) or f"stato {stato}"

            if stato == 429:
                secondi = attesa_limite(testa, dati)
                if secondi > ATTESA_LIMITE_MAX_S:
                    raise QuotaFinita(f"il fornitore chiede di aspettare {secondi:.0f} s: probabilmente è finita "
                                      "la quota di oggi")
                if tentativo == TENTATIVI_TRASPORTO:
                    raise QuotaFinita(f"limite di richieste raggiunto {TENTATIVI_TRASPORTO} volte di fila ({ultimo})")
                print(f"  il fornitore chiede di rallentare: riprovo tra {secondi:.0f} s")
                time.sleep(secondi)
                continue
            # OpenRouter a volte risponde 200 con un errore del fornitore e senza choices: non è una risposta
            # del modello, quindi si riprova come un errore del server.
            senza_risposta = stato == 200 and not dati.get("choices")
            if senza_risposta:
                ultimo = messaggio_errore(dati) or "risposta senza choices"
            if stato == 0 or stato == 408 or stato >= 500 or senza_risposta:
                if tentativo < TENTATIVI_TRASPORTO:
                    secondi = self.cfg["attesa_errore"] * tentativo
                    print(f"  {ultimo}: riprovo tra {secondi:.0f} s")
                    time.sleep(secondi)
                continue
            if stato != 200:
                raise Errore(f"{self.cfg['nome']} ha risposto {stato}: {ultimo}. Controlla chiave, modello e "
                             "parametri nel .env.")

            scelta = (dati.get("choices") or [{}])[0]
            contenuto = (scelta.get("message") or {}).get("content")
            if not isinstance(contenuto, str):
                # Il backend (client.js) lo tratta come errore: la segnalazione resta senza classificazione
                # e npm run classifica la riprova. Qui diventa esito "errore", che si riprova al rilancio.
                return {"errore": "risposta senza contenuto testuale", "tentativi": tentativo,
                        "motivo_fine": scelta.get("finish_reason") or "", "modello": dati.get("model") or "",
                        "durata_ms": durata}
            return {"contenuto": contenuto, "motivo_fine": scelta.get("finish_reason") or "",
                    "modello": dati.get("model") or "", "durata_ms": durata, "tentativi": tentativo}
        return {"errore": ultimo, "tentativi": TENTATIVI_TRASPORTO}


def elenco_openrouter(cfg):
    stato, _, dati, _ = http_json("GET", f"{cfg['url']}/models")
    if stato != 200 or not isinstance(dati.get("data"), list):
        raise Errore(f"Elenco dei modelli di OpenRouter non disponibile (stato {stato}).")
    return {m["id"]: m for m in dati["data"]}


def gratuito(m):
    """Gratuito e che risponde solo con testo (esclude, per esempio, i modelli che generano musica)."""
    prezzi = m.get("pricing") or {}
    senza_costo = m["id"].endswith(":free") or (str(prezzi.get("prompt")) in ("0", "0.0")
                                                and str(prezzi.get("completion")) in ("0", "0.0"))
    uscite = (m.get("architecture") or {}).get("output_modalities") or ["text"]
    return senza_costo and uscite == ["text"]


def controlla_modello_openrouter(cfg):
    modelli = elenco_openrouter(cfg)
    if cfg["modello"] not in modelli:
        raise Errore(f"Il modello {cfg['modello']} non è nell'elenco di OpenRouter: forse è stato ritirato.")
    if not gratuito(modelli[cfg["modello"]]):
        raise Errore(f"{cfg['modello']} non è gratuito: scegli un modello con :free.")


def descrivi(cfg):
    """Riga che dice dove vanno le richieste, da stampare prima di mandarne."""
    host = urllib.parse.urlsplit(cfg["url"]).netloc or cfg["url"]
    testo = (f"{cfg['nome']}: {host}, modello {cfg['modello']}, "
             f"reasoning_effort {cfg['ragionamento'] or 'non inviato'}")
    if cfg["fornitore"] == "backend" and "mistral" in host:
        testo += ("\nAttenzione: il .env punta ancora a Mistral (il .env.example di prima della PR #38). Per Gemini "
                  "imposta LLM_BASE_URL, LLM_MODEL e LLM_REASONING_EFFORT come spiega README-llm.md.")
    return testo


def apri_client(cfg, uscita):
    if cfg["fornitore"] == "openrouter":
        controlla_modello_openrouter(cfg)
    contatore = Contatore(uscita, cfg["fornitore"])
    if cfg["fornitore"] == "openrouter" and contatore.oggi >= LIMITE_GIORNALIERO_OPENROUTER:
        print(f"Attenzione: oggi hai già fatto {contatore.oggi} richieste a OpenRouter; senza credito il limite "
              f"è {LIMITE_GIORNALIERO_OPENROUTER} al giorno.")
    return Client(cfg, contatore)


# ---------------------------------------------------------------- prompt e dataset

def normalizza(testo):
    return re.sub(r"\s+", " ", testo).strip().lower()


def leggi_prompt(percorso):
    percorso = Path(percorso)
    if not percorso.exists():
        raise Errore(f"Non trovo il prompt in {percorso}. Lancia lo script dalla cartella data/ di una copia del "
                     "repo, dove c'è backend/prompts/classifica-segnalazione.txt, oppure indica il file con --prompt.")
    testo = percorso.read_text(encoding="utf-8")
    for nome in ("CATEGORIE", "URGENZE", "IMPIANTI", "COMUNE_SOCIO"):
        if "{{" + nome + "}}" not in testo:
            print(f"Attenzione: il prompt non contiene {{{{{nome}}}}}: il modello non riceverà quell'elenco.")
    sconosciuti = sorted(set(re.findall(r"\{\{[^{}]*\}\}", SEGNAPOSTO.sub("", testo))))
    if sconosciuti:
        print(f"Attenzione: segnaposto che il backend non conosce, inviati così come sono: {', '.join(sconosciuti)}")
    return testo


def esempi_nel_prompt(modello_prompt, segnalazioni):
    """Id delle segnalazioni copiate negli esempi del prompt (testi tra « e », di almeno 30 caratteri)."""
    citazioni = [c for c in (normalizza(t) for t in re.findall(r"«([^»]+)»", modello_prompt)) if len(c) >= 30]
    trovati = set()
    for i, r in segnalazioni.items():
        testo = normalizza(r["testo"])
        if len(testo) >= 30 and any(c in testo or testo in c for c in citazioni):
            trovati.add(i)
    return trovati, len(citazioni)


def carica_contesto(args):
    modello_prompt = leggi_prompt(args.prompt)
    segnalazioni = {int(r["id"]): r for r in leggi_csv(args.dati, "segnalazione")}
    sviluppo = sorted(int(r["segnalazione_id"]) for r in leggi_csv(args.dati, "segnalazione_etichette_sviluppo"))
    esempi, citazioni = esempi_nel_prompt(modello_prompt, segnalazioni)
    fuori = sorted(esempi - set(sviluppo))
    if fuori:
        raise Errore(f"Il prompt contiene come esempio il testo delle segnalazioni {fuori}, che non sono nel set di "
                     "sviluppo. Gli esempi si prendono solo dal set di sviluppo (docs/llm.md): toglile dal prompt.")
    return SimpleNamespace(
        prompt=modello_prompt, impronta=hashlib.sha256(modello_prompt.encode("utf-8")).hexdigest()[:10],
        impianti=leggi_csv(args.dati, "impianto"), segnalazioni=segnalazioni, sviluppo=sviluppo,
        comuni={r["id"]: r["comune"] for r in leggi_csv(args.dati, "socio")},
        esempi=esempi, citazioni=citazioni)


def ids_del_set(args, ctx):
    """Le segnalazioni da classificare e valutare, in ordine di id. Stessa funzione per classifica e valuta."""
    if args.set in ("test", "tutte") and not args.conferma_test:  # anche "tutte" contiene il test
        raise Errore(f"--set {args.set} comprende il set di test, che si usa una volta sola, alla fine: "
                     "aggiungi --conferma-test quando il prompt è definitivo.")
    if args.set == "sviluppo":  # gli esempi del prompt non contano: il modello ha già la risposta
        ids = [i for i in ctx.sviluppo if i not in ctx.esempi]
    elif args.set == "test":
        sviluppo = set(ctx.sviluppo)
        ids = [i for i in ctx.segnalazioni if i not in sviluppo]
    else:
        ids = list(ctx.segnalazioni)
    ids = sorted(i for i in ids if i in ctx.segnalazioni)
    return ids[:args.limite] if args.limite else ids


def messaggi_per(ctx, i):
    r = ctx.segnalazioni[i]
    return costruisci_messaggi(ctx.prompt, r["testo"], ctx.impianti, ctx.comuni.get(r["socio_id"], ""))


def percorso_classificazione(uscita, cfg, set_, impronta):
    ragionamento = f"rag-{cfg['ragionamento']}" if cfg["ragionamento"] else "rag-predefinito"
    return Path(uscita) / f"classificazione_{slug(cfg['modello'])}_{ragionamento}_{set_}_{impronta}.csv"


# ---------------------------------------------------------------- comandi

def cmd_modelli(args):
    cfg = configura(args, serve_chiave=args.fornitore == "backend", serve_modello=False)
    if args.fornitore == "backend":
        stato, _, dati, _ = http_json("GET", f"{cfg['url']}/models", chiave=cfg["chiave"])
        if stato != 200 or not isinstance(dati.get("data"), list):
            raise Errore(f"Elenco dei modelli non disponibile (stato {stato}): {messaggio_errore(dati)}")
        print(f"Modelli disponibili con la tua chiave ({cfg['url']}):\n")
        for m in sorted(str(m.get("id", "")).removeprefix("models/") for m in dati["data"]):
            print(f"  {m}")
        print(f"\nIl backend usa {cfg['modello']} (LLM_MODEL). Per provarne un altro: --modello NOME.")
        return
    modelli = elenco_openrouter(cfg)
    liberi = sorted((m for m in modelli.values() if gratuito(m)), key=lambda m: m["id"])
    print(f"{len(liberi)} modelli gratuiti su OpenRouter, oggi:\n")
    print(f"{'modello':<58} {'risposta JSON':<14} contesto")
    for m in liberi:
        json_ok = "sì" if "response_format" in (m.get("supported_parameters") or []) else "no"
        nota = "  (sceglie un modello a caso: non usarlo per le misure)" if m["id"] == "openrouter/free" else ""
        print(f"{m['id']:<58} {json_ok:<14} {m.get('context_length')}{nota}")
    print("\nIl backend chiede una risposta JSON: preferisci i modelli con 'sì'.")


def cmd_anteprima(args):
    cfg = configura(args, serve_chiave=False)
    ctx = carica_contesto(args)
    if args.id not in ctx.sviluppo:
        raise Errore("L'anteprima si fa solo con le segnalazioni del set di sviluppo.")
    system, user = messaggi_per(ctx, args.id)
    print(f"Prompt {args.prompt} (impronta {ctx.impronta})")
    print(descrivi(cfg))
    print(f"Richiesta: temperature 0, max_tokens {MAX_TOKENS}, risposta JSON")
    if args.id in ctx.esempi:
        print(f"Nota: la segnalazione {args.id} è uno degli esempi del prompt, quindi non conta nella misura.")
    print("\n===== messaggio system =====\n" + system + "\n\n===== messaggio user =====\n" + user)


def cmd_classifica(args):
    uscita = Path(args.uscita)
    cfg = configura(args, serve_chiave=True)
    if cfg["modello"] == "openrouter/free":
        raise Errore("openrouter/free sceglie ogni volta un modello diverso: per le misure usa un modello fisso.")
    ctx = carica_contesto(args)
    da_fare = ids_del_set(args, ctx)
    ids_impianti = {int(r["id"]) for r in ctx.impianti}
    file_out = percorso_classificazione(uscita, cfg, args.set, ctx.impronta)
    fatte = {int(r["segnalazione_id"]) for r in leggi_risultati(file_out, COLONNE_RISULTATO)
             if r["esito"] in ESITI_DEFINITIVI}
    rimaste = [i for i in da_fare if i not in fatte]
    print(descrivi(cfg))
    print(f"Prompt {ctx.impronta}, set {args.set}")
    print(f"Esempi tra « » nel prompt: {ctx.citazioni}; copiati da segnalazioni del dataset: {len(ctx.esempi)}.")
    if args.set == "sviluppo" and ctx.esempi:
        print(f"Escluse dalla misura le segnalazioni usate come esempi: {sorted(ctx.esempi)}")
    print(f"Segnalazioni da misurare: {len(da_fare)}; già fatte: {len(da_fare) - len(rimaste)}; "
          f"da fare: {len(rimaste)}.")
    if not rimaste:
        print(f"Niente da fare. Risultati in {file_out}")
        return

    client = apri_client(cfg, uscita)
    esiti, errori_di_fila = Counter(), 0
    try:
        for i in rimaste:
            system, user = messaggi_per(ctx, i)
            risposta = client.chiedi(system, user, MAX_TOKENS, json_mode=True)
            valore = None
            if "errore" in risposta:
                esito = "errore"
            else:
                valore = leggi_risposta(risposta["contenuto"], ids_impianti)
                esito = ("ok" if valore else
                         "troncata" if risposta["motivo_fine"] == "length" else "risposta_non_valida")
            aggiungi_righe(file_out, COLONNE_RISULTATO, [{
                "segnalazione_id": i, "categoria_llm": valore[0] if valore else "",
                "urgenza_llm": valore[1] if valore else "",
                "impianto_id_llm": valore[2] if valore and valore[2] is not None else "",
                "esito": esito, "motivo_fine": risposta.get("motivo_fine", ""),
                "durata_ms": risposta.get("durata_ms", ""), "tentativi": risposta["tentativi"],
                "modello_risposta": risposta.get("modello", ""), "prompt_hash": ctx.impronta,
                "ts_risposta": adesso()}])
            esiti[esito] += 1
            dettaglio = ""
            if args.set == "sviluppo" and valore:  # sul test non si stampa niente oltre all'esito
                dettaglio = f" {valore[0]} / {valore[1]} / impianto {valore[2] if valore[2] is not None else '—'}"
            durata = f" ({risposta['durata_ms']} ms)" if "durata_ms" in risposta else f" ({risposta['errore']})"
            print(f"  segnalazione {i}: {esito}{dettaglio}{durata}")
            errori_di_fila = errori_di_fila + 1 if esito == "errore" else 0
            if errori_di_fila >= ERRORI_DI_FILA_MAX:
                print(f"\nMi fermo: {ERRORI_DI_FILA_MAX} segnalazioni di fila senza risposta dal fornitore. "
                      "Rilancia lo stesso comando più tardi: riprova solo quelle.")
                sys.exit(1)
    except QuotaFinita as e:
        print(f"\nMi fermo: {e}.")
        print("I risultati sono salvati: rilancia lo stesso comando più tardi e riparte da dove si è fermato.")
        print(f"File: {file_out}")
        sys.exit(3)
    print(f"\nFatto in {client.fatte} richieste: " + ", ".join(f"{k} {v}" for k, v in sorted(esiti.items())))
    print(f"File: {file_out}")
    if esiti["errore"]:
        print("Le segnalazioni con esito 'errore' non hanno avuto risposta: rilancia lo stesso comando per riprovarle.")


def ultima_riga_per_id(righe):
    ultime = {}
    for r in righe:
        ultime[int(r["segnalazione_id"])] = r
    return ultime


def tabella(intestazione, righe):
    testo = "| " + " | ".join(intestazione) + " |\n|" + "---|" * len(intestazione) + "\n"
    return testo + "".join("| " + " | ".join(str(c) for c in r) + " |\n" for r in righe)


def pct(a, b):
    return f"{100 * a / b:.1f}%" if b else "—"


def in_ms(valore):
    return "—" if valore is None else valore


def percentile(valori, quota):
    ordinati = sorted(valori)
    return ordinati[max(0, math.ceil(quota * len(ordinati)) - 1)] if ordinati else None


def cmd_valuta(args):
    uscita = Path(args.uscita)
    if args.set == "tutte":
        raise Errore("Si valuta solo il set di sviluppo o di test.")
    cfg = configura(args, serve_chiave=False)
    ctx = carica_contesto(args)
    ids = ids_del_set(args, ctx)
    if args.file:
        file_in = Path(args.file)
        if not file_in.is_file():
            raise Errore(f"--file: {file_in} non esiste.")
    else:
        file_in = percorso_classificazione(uscita, cfg, args.set, ctx.impronta)
        if not file_in.exists():
            vecchi = sorted(uscita.glob(file_in.name.replace(ctx.impronta, "*")), key=lambda p: p.stat().st_mtime)
            if not vecchi:
                raise Errore("Nessun file di classificazione per questo modello e questo set. Lancia prima classifica.")
            file_in = vecchi[-1]
    previste = ultima_riga_per_id(leggi_risultati(file_in, COLONNE_RISULTATO))
    impronte_file = sorted({r["prompt_hash"] for r in previste.values()})
    avviso = ""
    if impronte_file and impronte_file != [ctx.impronta]:
        avviso = (f"Attenzione: il file è stato prodotto con il prompt {', '.join(impronte_file)}, ma il prompt "
                  f"attuale è {ctx.impronta}. Rilancia classifica per misurare quello attuale.")
        print(avviso)
    nome_etichette = "segnalazione_etichette_sviluppo" if args.set == "sviluppo" else "segnalazione_etichette"
    etichette = {int(r["segnalazione_id"]): r for r in leggi_csv(args.dati, nome_etichette) if r["set"] == args.set}
    vere = [etichette[i] for i in ids if i in etichette]
    n = len(vere)
    if n == 0:
        raise Errore("Nessuna etichetta per questo set.")

    def esito(i):
        r = previste.get(i)
        return r["esito"] if r else "mancante"

    def prevista(i, campo):
        r = previste.get(i)
        return r[campo] if r and r["esito"] == "ok" else None

    esiti = Counter(esito(int(v["segnalazione_id"])) for v in vere)
    durate = [int(previste[int(v["segnalazione_id"])]["durata_ms"]) for v in vere
              if previste.get(int(v["segnalazione_id"])) and previste[int(v["segnalazione_id"])]["durata_ms"]]
    al_primo = sum(1 for v in vere if previste.get(int(v["segnalazione_id"]))
                   and previste[int(v["segnalazione_id"])]["tentativi"] == "1")
    giuste_cat = giuste_urg = giuste_entrambe = giusti_imp = 0
    con_imp = giusti_con_imp = senza_imp = falsi_imp = 0
    confusione, sbagliate = Counter(), []
    for v in vere:
        i = int(v["segnalazione_id"])
        cat, urg, imp = prevista(i, "categoria_llm"), prevista(i, "urgenza_llm"), prevista(i, "impianto_id_llm")
        confusione[(v["categoria_vera"], cat or "non_classificata")] += 1
        giuste_cat += cat == v["categoria_vera"]
        giuste_urg += urg == v["urgenza_vera"]
        giuste_entrambe += cat == v["categoria_vera"] and urg == v["urgenza_vera"]
        giusti_imp += cat is not None and imp == v["impianto_id_vero"]
        if v["impianto_id_vero"]:
            con_imp += 1
            giusti_con_imp += cat is not None and imp == v["impianto_id_vero"]
        else:
            senza_imp += 1
            falsi_imp += bool(imp)
        if cat != v["categoria_vera"] or urg != v["urgenza_vera"] or imp != v["impianto_id_vero"]:
            sbagliate.append([i, ctx.segnalazioni[i]["canale"], esito(i),
                              f"{v['categoria_vera']} → {cat or '—'}", f"{v['urgenza_vera']} → {urg or '—'}",
                              f"{v['impianto_id_vero'] or '—'} → {imp or '—'}"])

    maggioritaria_cat, n_cat = Counter(v["categoria_vera"] for v in vere).most_common(1)[0]
    maggioritaria_urg, n_urg = Counter(v["urgenza_vera"] for v in vere).most_common(1)[0]
    modelli_risposta = sorted({r["modello_risposta"] for r in previste.values() if r["modello_risposta"]})

    per_categoria = []
    for c in CODICI_CATEGORIA:
        vp = confusione[(c, c)]
        prev = sum(q for (_, p), q in confusione.items() if p == c)
        reali = sum(q for (t, _), q in confusione.items() if t == c)
        precisione = vp / prev if prev else 0
        richiamo = vp / reali if reali else 0
        f1 = 2 * precisione * richiamo / (precisione + richiamo) if precisione + richiamo else 0
        per_categoria.append([c, reali, f"{precisione:.2f}", f"{richiamo:.2f}", f"{f1:.2f}"])
    colonne_conf = CODICI_CATEGORIA + ["non_classificata"]
    nomi_esiti = ["ok", "risposta_non_valida", "troncata", "errore", "mancante"]

    report = [
        f"# Classificazione LLM: set di {args.set}\n",
        f"- Data: {adesso()}",
        f"- Fornitore: {cfg['nome']}; modello: `{cfg['modello']}`; modelli che hanno risposto: "
        f"{', '.join(modelli_risposta) or '—'}",
        f"- Richiesta come il backend: temperature 0, max_tokens {MAX_TOKENS}, risposta JSON, "
        f"reasoning_effort {cfg['ragionamento'] or 'non inviato'}; una richiesta per segnalazione",
        f"- Prompt: `{Path(args.prompt).name}`, impronta {', '.join(impronte_file) or '—'}",
        f"- File: `{file_in.name}`" + (f"; solo le prime {args.limite} segnalazioni del set" if args.limite else ""),
        *([f"- Escluse {len(ctx.esempi)} segnalazioni di sviluppo usate come esempi nel prompt: "
           f"{', '.join(map(str, sorted(ctx.esempi)))}"] if args.set == "sviluppo" and ctx.esempi else []),
        *([f"- {avviso}"] if avviso else []),
        f"- Segnalazioni misurate: {n}. Quelle senza una risposta valida contano come sbagliate: il portale "
        "le salverebbe senza classificazione.\n",
        "## Esiti delle richieste\n",
        tabella(["Esito", "Segnalazioni", "Quota"], [[e, esiti[e], pct(esiti[e], n)] for e in nomi_esiti if esiti[e]]),
        f"\nTempi di risposta: mediana {round(statistics.median(durate)) if durate else '—'} ms, "
        f"90° percentile {in_ms(percentile(durate, 0.9))} ms, massimo {in_ms(max(durate, default=None))} ms. "
        f"Risposte arrivate al primo tentativo: {pct(al_primo, n)} (le altre dopo un tempo scaduto, un errore "
        "del server o un limite di richieste).\n",
        "## Risultati\n",
        tabella(["Misura", "Valore", "Riferimento: classe più frequente"], [
            ["Categoria giusta", pct(giuste_cat, n), f"{pct(n_cat, n)} (sempre {maggioritaria_cat})"],
            ["Urgenza giusta", pct(giuste_urg, n), f"{pct(n_urg, n)} (sempre {maggioritaria_urg})"],
            ["Categoria e urgenza giuste", pct(giuste_entrambe, n), "—"],
            ["Impianto giusto (anche 'nessuno')", pct(giusti_imp, n), "—"],
            [f"Impianto giusto, quando il testo ne cita uno ({con_imp})", pct(giusti_con_imp, con_imp), "—"],
            [f"Impianto inventato, quando il testo non ne cita ({senza_imp})", pct(falsi_imp, senza_imp), "—"],
        ]),
        "\n## Per categoria\n",
        tabella(["Categoria", "Segnalazioni", "Precisione", "Richiamo", "F1"], per_categoria),
        "\n## Matrice di confusione (righe: vera, colonne: prevista)\n",
        tabella(["vera \\ prevista"] + colonne_conf,
                [[t] + [confusione[(t, p)] for p in colonne_conf] for t in CODICI_CATEGORIA]),
    ]
    if args.set == "sviluppo":
        report += [
            "\n## Segnalazioni sbagliate (vera → prevista)\n",
            "Il testo è in `segnalazione.csv`, con lo stesso id.\n",
            tabella(["id", "canale", "esito", "categoria", "urgenza", "impianto"], sbagliate) if sbagliate
            else "Nessuna.\n",
            "\nMisura sul set di sviluppo: serve a migliorare il prompt, non è il risultato finale.",
        ]
    file_report = uscita / f"report_{file_in.stem}.md"
    file_report.parent.mkdir(parents=True, exist_ok=True)
    file_report.write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"Set {args.set}: {n} segnalazioni; esiti: " + ", ".join(f"{e} {esiti[e]}" for e in nomi_esiti if esiti[e]))
    print(f"  categoria giusta {pct(giuste_cat, n)} (classe più frequente: {pct(n_cat, n)})")
    print(f"  urgenza giusta   {pct(giuste_urg, n)} (classe più frequente: {pct(n_urg, n)})")
    print(f"  impianto giusto  {pct(giusti_imp, n)}; quando citato {pct(giusti_con_imp, con_imp)}")
    print(f"Report: {file_report}")


def cmd_sintesi(args):
    uscita = Path(args.uscita)
    cfg = configura(args, serve_chiave=True)
    sistema = PROMPT_SINTESI.read_text(encoding="utf-8")
    impronta = hashlib.sha256(sistema.encode("utf-8")).hexdigest()[:10]
    file_out = uscita / f"sintesi_{slug(cfg['modello'])}_{impronta}.csv"
    fatti = {int(r["verbale_id"]) for r in leggi_risultati(file_out, COLONNE_SINTESI)}
    verbali = [r for r in leggi_csv(args.dati, "verbale") if int(r["id"]) not in fatti]
    print(f"Verbali da riassumere: {len(verbali)} con {cfg['modello']}")
    if not verbali:
        print(f"Niente da fare. File: {file_out}")
        return
    client = apri_client(cfg, uscita)
    try:
        for v in verbali:
            risposta = client.chiedi(sistema, maschera_dati_personali(v["testo"]), 1500, json_mode=False)
            testo = risposta.get("contenuto")
            if "errore" in risposta or not isinstance(testo, str) or not testo.strip() \
                    or risposta["motivo_fine"] == "length":
                print(f"  verbale {v['id']}: nessuna risposta completa, rilancia il comando per riprovarlo")
                continue
            aggiungi_righe(file_out, COLONNE_SINTESI, [{
                "verbale_id": v["id"], "sintesi": testo.strip(), "modello_risposta": risposta["modello"],
                "prompt_hash": impronta, "ts_risposta": adesso()}])
            print(f"  verbale {v['id']}: fatto")
    except QuotaFinita as e:
        print(f"\nMi fermo: {e}. Rilancia più tardi: riparte dai verbali mancanti.")
        sys.exit(3)
    print(f"File: {file_out}")


def main():
    for flusso in (sys.stdout, sys.stderr):  # su Windows le lettere accentate altrimenti si rompono
        if hasattr(flusso, "reconfigure"):
            flusso.reconfigure(encoding="utf-8")
    carica_env()
    ap = argparse.ArgumentParser(description="Misura il prompt LLM del backend sulle segnalazioni del dataset.")
    sotto = ap.add_subparsers(dest="comando", required=True)

    def comuni(p, con_set=True, con_prompt=True):
        p.add_argument("--fornitore", choices=list(FORNITORI), default="backend",
                       help="backend = LLM_BASE_URL, LLM_MODEL e LLM_API_KEY del .env, come il portale (oggi "
                            "Gemini); openrouter = un modello gratuito di OpenRouter")
        p.add_argument("--modello", help="per provare un modello diverso da quello del .env")
        p.add_argument("--dati", default=str(CARTELLA_DATA / "output"), help="cartella dei CSV del dataset completo")
        p.add_argument("--uscita", default=str(CARTELLA_DATA / "output" / "llm"), help="cartella dei risultati")
        if con_prompt:
            p.add_argument("--prompt", default=str(PROMPT_BACKEND), help="file del prompt (predefinito: quello "
                                                                          "del backend)")
        if con_set:
            p.add_argument("--set", choices=["sviluppo", "test", "tutte"], default="sviluppo")
            p.add_argument("--conferma-test", action="store_true", help="obbligatorio per --set test e --set tutte")
            p.add_argument("--limite", type=int, help="solo le prime N segnalazioni del set, in ordine di id")

    p = sotto.add_parser("modelli", help="elenca i modelli disponibili")
    p.add_argument("--fornitore", choices=list(FORNITORI), default="backend")
    p = sotto.add_parser("anteprima", help="mostra i messaggi che il backend manderebbe per una segnalazione")
    comuni(p, con_set=False)
    p.add_argument("--id", type=int, required=True, help="id di una segnalazione del set di sviluppo")
    p = sotto.add_parser("classifica", help="classifica le segnalazioni di un set, una richiesta per segnalazione")
    comuni(p)
    p.add_argument("--max-richieste", type=int, help="si ferma dopo N richieste (predefinito: 100 con il backend, "
                                                     "45 con OpenRouter)")
    p = sotto.add_parser("valuta", help="confronta le risposte con le etichette vere")
    comuni(p)
    p.add_argument("--file", help="file di classificazione da valutare (predefinito: quello del prompt attuale)")
    p = sotto.add_parser("sintesi", help="riassume i verbali")
    comuni(p, con_set=False, con_prompt=False)
    p.add_argument("--max-richieste", type=int)

    args = ap.parse_args()
    for nome in ("limite", "max_richieste"):
        if getattr(args, nome, None) is not None and getattr(args, nome) < 1:
            ap.error(f"--{nome.replace('_', '-')} deve essere almeno 1")
    try:
        {"modelli": cmd_modelli, "anteprima": cmd_anteprima, "classifica": cmd_classifica, "valuta": cmd_valuta,
         "sintesi": cmd_sintesi}[args.comando](args)
    except Errore as e:
        print(f"Errore: {e}", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
