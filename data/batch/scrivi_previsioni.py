"""Scrive nel database le previsioni e le anomalie preparate dai notebook (data/notebook/modelli, step A-E).

Uso (la connessione si legge SOLO dalla variabile d'ambiente DATABASE_URL, mai dal codice):

    export DATABASE_URL="postgresql://utente:password@localhost:5432/nome_database"
    (su Windows PowerShell:  $env:DATABASE_URL = "postgresql://...")

    python scrivi_previsioni.py --cartella <cartella db/ preparata dallo step E>           PROVA: fa tutto e annulla
    python scrivi_previsioni.py --cartella <cartella db/ preparata dallo step E> --scrivi  scrive davvero

Opzioni:
    --senza-periodi      salta le 3 tabelle previsione_periodo_* (se la migrazione non c'è ancora)
    --senza-anomalie     non scrive anomalia.csv
    --con-ripartizione   scrive anche i mesi previsti in ripartizione_mensile (deciso: NO)

Cosa fa, tutto in UNA transazione (o si scrive tutto o non si scrive niente):
  1. controlla che lo step E abbia superato i suoi controlli (manifest.json);
  2. controlla che le tabelle esistano, che impianti e soci esistano nel database
     e che le previsioni non tocchino dati reali;
  3. previsioni: cancella le righe previste che toccano il futuro (e solo quelle) e le riscrive;
  4. anomalie: aggiunge solo quelle nuove. Salta un'anomalia del CSV se si sovrappone nel tempo
     a una già presente sullo stesso impianto (anche con un inizio diverso di qualche ora), così
     non nascono doppioni e un'anomalia chiusa dall'operatore resta chiusa. L'id lo assegna il database;
  5. controlla che il numero di righe scritte sia quello atteso.
Non tocca mai i dati reali (produzione_oraria, consumo_orario, ...). Rilanciarlo con gli stessi file
dà lo stesso risultato.

Dipendenze: pip install "psycopg[binary]"
"""

import argparse
import csv
import json
import os
from datetime import datetime
from pathlib import Path

import psycopg

TABELLE_ORARIE = {"previsione_produzione": "impianto_id", "previsione_consumo": "socio_id"}
TABELLE_PERIODI = ["previsione_periodo_impianto", "previsione_periodo_socio", "previsione_periodo_comunita"]

FILTRO_PERIODI = (
    "((tipo_periodo = 'settimana' AND periodo + 7 > %s::date) "
    "OR (tipo_periodo = 'mese' AND (periodo + interval '1 month')::date > %s::date))"
)


def fermati(messaggio: str) -> None:
    raise SystemExit(f"ERRORE: {messaggio}")


def intestazione(percorso: Path) -> list[str]:
    with open(percorso, encoding="utf-8", newline="") as f:
        return next(csv.reader(f))


def valori_colonna(percorso: Path, colonna: str) -> set[int]:
    with open(percorso, encoding="utf-8", newline="") as f:
        return {int(riga[colonna]) for riga in csv.DictReader(f)}


def copia(cur, tabella: str, percorso: Path) -> None:
    colonne = ", ".join(intestazione(percorso))
    with open(percorso, "rb") as f, cur.copy(f"COPY {tabella} ({colonne}) FROM STDIN WITH (FORMAT csv, HEADER true)") as copy:
        while blocco := f.read(1 << 20):
            copy.write(blocco)


def leggi_ora(testo: str) -> datetime:
    """'2026-06-01T11:00:00Z' -> datetime con fuso UTC."""
    return datetime.fromisoformat(testo.replace("Z", "+00:00"))


def si_sovrappone(inizio: datetime, fine: datetime, esistenti: list) -> bool:
    """True se [inizio, fine) si sovrappone a un intervallo già presente (fine nulla = anomalia ancora aperta)."""
    return any(inizio < (f_es or datetime.max.replace(tzinfo=inizio.tzinfo)) and fine > i_es for i_es, f_es in esistenti)


def scrivi_anomalie(cur, percorso: Path) -> tuple[int, int, int]:
    """Inserisce le anomalie nuove; salta quelle che si sovrappongono a una già presente sullo stesso impianto.

    Restituisce (righe nel CSV, inserite, saltate perché sovrapposte).
    """
    with open(percorso, encoding="utf-8", newline="") as f:
        righe = list(csv.DictReader(f))

    # Le anomalie già nel database, per impianto
    cur.execute("SELECT impianto_id, inizio, fine FROM anomalia")
    esistenti: dict[int, list] = {}
    for impianto_id, inizio, fine in cur.fetchall():
        esistenti.setdefault(impianto_id, []).append((inizio, fine))

    # Il seed scrive le anomalie con l'id esplicito: allineiamo il contatore dell'id prima di inserire senza id
    cur.execute("SELECT pg_get_serial_sequence('anomalia', 'id')")
    seq = cur.fetchone()[0]
    if seq is None:
        fermati("la colonna anomalia.id non ha un contatore automatico: controlla la migrazione.")
    cur.execute("SELECT setval(%s, COALESCE((SELECT max(id) FROM anomalia), 0) + 1, false)", (seq,))

    inserite = saltate = 0
    for r in righe:
        impianto_id = int(r["impianto_id"])
        inizio, fine = leggi_ora(r["inizio"]), leggi_ora(r["fine"])
        gia = esistenti.setdefault(impianto_id, [])
        if si_sovrappone(inizio, fine, gia):
            saltate += 1
            continue
        cur.execute(
            """
            INSERT INTO anomalia (impianto_id, inizio, fine, tipo, score, stato)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (impianto_id, inizio) DO NOTHING
            """,
            (impianto_id, inizio, fine, r["tipo"], float(r["score"]), r["stato"]),
        )
        if cur.rowcount:
            inserite += 1
            gia.append((inizio, fine))
        else:
            saltate += 1
    return len(righe), inserite, saltate


def main() -> None:
    parser = argparse.ArgumentParser(description="Scrive previsioni e anomalie nel database (di default è solo una prova)")
    parser.add_argument("--cartella", required=True, help="cartella db/ con i CSV e manifest.json")
    parser.add_argument("--scrivi", action="store_true", help="scrive davvero (senza questa opzione annulla tutto alla fine)")
    parser.add_argument("--con-ripartizione", action="store_true", help="scrive anche i mesi previsti in ripartizione_mensile")
    parser.add_argument("--senza-periodi", action="store_true", help="salta le 3 tabelle previsione_periodo_* se non migrate")
    parser.add_argument("--senza-anomalie", action="store_true", help="non scrive anomalia.csv anche se presente")
    args = parser.parse_args()

    url = os.environ.get("DATABASE_URL")
    if not url:
        fermati("la variabile d'ambiente DATABASE_URL non è impostata.")
    cartella = Path(args.cartella)
    percorso_manifest = cartella / "manifest.json"
    if not percorso_manifest.exists():
        fermati(f"manca {percorso_manifest}: esegui prima il notebook dello step E.")
    manifest = json.loads(percorso_manifest.read_text(encoding="utf-8"))
    if not manifest.get("controlli_ok"):
        fermati("il notebook dello step E non ha superato tutti i controlli: non si scrive niente.")

    inizio = manifest["inizio_futuro"]
    inizio_data = inizio[:10]
    tabelle = list(TABELLE_ORARIE) + ([] if args.senza_periodi else TABELLE_PERIODI)
    if args.con_ripartizione:
        if not (cartella / "ripartizione_mensile.csv").exists():
            fermati("manca ripartizione_mensile.csv: imposta SCRIVI_RIPARTIZIONE_MENSILE = True nello step E.")
        tabelle.append("ripartizione_mensile")

    for t in tabelle:
        if not (cartella / f"{t}.csv").exists():
            fermati(f"manca il file {t}.csv in {cartella}.")
        if t not in manifest["righe"]:
            fermati(f"{t}.csv non risulta nel manifest: va preparato dallo step E.")

    usa_anomalie = (not args.senza_anomalie) and (cartella / "anomalia.csv").exists()

    print(f"{'SCRITTURA' if args.scrivi else 'PROVA (non si scrive niente)'} - previsioni dal {inizio}")
    with psycopg.connect(url) as conn:
        cur = conn.cursor()

        cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()")
        presenti = {r[0] for r in cur.fetchall()}
        richieste = tabelle + (["anomalia"] if usa_anomalie else [])
        mancanti = [t for t in richieste if t not in presenti]
        if mancanti:
            fermati(f"mancano le tabelle {mancanti} nel database (usa --senza-periodi se le 3 tabelle nuove non sono state migrate).")

        controlli_anagrafica = [
            ("impianto", "previsione_produzione", "impianto_id"),
            ("socio", "previsione_consumo", "socio_id"),
        ]
        if usa_anomalie:
            controlli_anagrafica.append(("impianto", "anomalia", "impianto_id"))

        for anagrafica, tabella, colonna in controlli_anagrafica:
            cur.execute(f"SELECT id FROM {anagrafica}")
            nel_db = {r[0] for r in cur.fetchall()}
            non_trovati = valori_colonna(cartella / f"{tabella}.csv", colonna) - nel_db
            if non_trovati:
                fermati(f"{tabella}.csv contiene {colonna} non presenti nel database: {sorted(non_trovati)}.")

        for reale in ["produzione_oraria", "consumo_orario"]:
            cur.execute(f"SELECT max(ts) >= %s::timestamptz, max(ts) FROM {reale}", (inizio,))
            sovrapposto, ultimo = cur.fetchone()
            if sovrapposto:
                fermati(f"{reale} contiene dati reali fino al {ultimo}: le previsioni non possono partire prima ({inizio}).")

        cancellate = {}
        for t in TABELLE_ORARIE:
            cur.execute(f"DELETE FROM {t} WHERE ts >= %s::timestamptz", (inizio,))
            cancellate[t] = cur.rowcount
        if not args.senza_periodi:
            for t in TABELLE_PERIODI:
                cur.execute(f"DELETE FROM {t} WHERE {FILTRO_PERIODI}", (inizio_data, inizio_data))
                cancellate[t] = cur.rowcount
        if args.con_ripartizione:
            with open(cartella / "ripartizione_mensile.csv", encoding="utf-8", newline="") as f:
                primo_mese = min(r["mese"] for r in csv.DictReader(f))
            cur.execute("SELECT max(date_trunc('month', ts AT TIME ZONE 'UTC'))::date >= %s::date FROM produzione_oraria", (primo_mese,))
            if cur.fetchone()[0]:
                fermati("ripartizione_mensile: i mesi previsti coincidono con mesi di dati reali.")
            cur.execute("DELETE FROM ripartizione_mensile WHERE mese >= %s::date", (primo_mese,))
            cancellate["ripartizione_mensile"] = cur.rowcount

        for t in tabelle:
            copia(cur, t, cartella / f"{t}.csv")

        esiti = []
        for t in tabelle:
            attese = manifest["righe"][t]
            if t in TABELLE_ORARIE:
                cur.execute(f"SELECT count(*) FROM {t} WHERE ts >= %s::timestamptz", (inizio,))
            elif t in TABELLE_PERIODI:
                cur.execute(f"SELECT count(*) FROM {t} WHERE {FILTRO_PERIODI}", (inizio_data, inizio_data))
            else:
                cur.execute(f"SELECT count(*) FROM {t} WHERE mese >= %s::date", (primo_mese,))
            trovate = cur.fetchone()[0]
            esiti.append((t, cancellate[t], attese, trovate))
            if trovate != attese:
                fermati(f"{t}: attese {attese} righe, nel database ne risultano {trovate}. Annullo tutto.")

        print(f"\n{'tabella':32s} {'cancellate':>11s} {'scritte':>9s}")
        for t, canc, attese, _ in esiti:
            print(f"{t:32s} {canc:>11,d} {attese:>9,d}")

        if usa_anomalie:
            lette_a, inserite_a, saltate_a = scrivi_anomalie(cur, cartella / "anomalia.csv")
            print(f"\nanomalia: {lette_a} nel CSV -> {inserite_a} nuove inserite, "
                  f"{saltate_a} saltate perché già presenti o sovrapposte a una già presente")

        if args.scrivi:
            conn.commit()
            print("\nFatto: scritto nel database.")
        else:
            conn.rollback()
            print("\nProva riuscita: tutto è andato a buon fine, ma NON è stato scritto niente. Aggiungi --scrivi per scrivere.")


if __name__ == "__main__":
    main()