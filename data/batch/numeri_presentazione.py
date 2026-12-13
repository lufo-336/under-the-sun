"""Numeri per il SAL finale e per il report: energia, incentivi, CO2, soci e anomalie.

Calcola tutto dalle tabelle di base, così vale sia per il campione sia per il completo, e
ricontrolla ripartizione_mensile. I periodi sono "anni di esercizio" da novembre a ottobre
(2024/25 = nov 2024 - ott 2025), perché il dataset parte il 1/11/2024. Mesi in UTC (§2).

Uso (dalla cartella data/):
    python batch/numeri_presentazione.py --cartella esempi
    python batch/numeri_presentazione.py --cartella output --salva output/numeri_presentazione.md
"""

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

DATA = Path(__file__).resolve().parent.parent


def tabella(df: pd.DataFrame, indice: bool = False) -> str:
    """Tabella in markdown se c'è la libreria tabulate, altrimenti testo semplice."""
    try:
        return df.to_markdown(index=indice)
    except ImportError:
        return df.to_string(index=indice)


def esercizio(ts: pd.Series) -> pd.Series:
    """'2024/25' per le date da nov 2024 a ott 2025."""
    anno = ts.dt.year + (ts.dt.month >= 11).astype(int)  # nov-dic contano nell'esercizio successivo
    return (anno - 1).astype(str) + "/" + (anno % 100).astype(str).str.zfill(2)


def carica(cartella: Path) -> dict:
    t = {}
    for nome in ["impianto", "socio", "parametro", "produzione_oraria", "consumo_orario", "ripartizione_mensile",
                 "bolletta", "anomalie_vere", "previsione_produzione"]:
        t[nome] = pd.read_csv(cartella / f"{nome}.csv")
    for nome in ["produzione_oraria", "consumo_orario", "previsione_produzione"]:
        t[nome]["ts"] = pd.to_datetime(t[nome]["ts"], utc=True)
    for nome in ["ripartizione_mensile", "bolletta"]:
        t[nome]["mese"] = pd.to_datetime(t[nome]["mese"], utc=True)
    for col in ["inizio", "fine"]:
        t["anomalie_vere"][col] = pd.to_datetime(t["anomalie_vere"][col], utc=True)
    t["socio"]["adesione"] = pd.to_datetime(t["socio"]["data_adesione"], utc=True)
    t["p"] = dict(zip(t["parametro"]["chiave"], t["parametro"]["valore"]))
    return t


def energia(t: dict) -> pd.DataFrame:
    prod = t["produzione_oraria"].assign(es=lambda d: esercizio(d["ts"]))
    c = t["consumo_orario"].merge(t["socio"][["id", "adesione"]], left_on="socio_id", right_on="id")
    c = c[c["ts"] >= c["adesione"]].assign(es=lambda d: esercizio(d["ts"]))  # solo soci attivi (§3.6)
    rip = t["ripartizione_mensile"].assign(es=lambda d: esercizio(d["mese"]))
    kwp = t["impianto"]["kwp"].sum()
    p = t["p"]

    df = pd.DataFrame({
        "ore": prod.groupby("es")["ts"].nunique(),
        "produzione_mwh": prod.groupby("es")["kwh"].sum() / 1000,
        "consumi_soci_attivi_mwh": c.groupby("es")["kwh"].sum() / 1000,
        "condivisa_mwh": rip.groupby("es")["kwh_condivisi"].sum() / 1000,
        "incentivo_eur": rip.groupby("es")["incentivo_eur"].sum(),
    })
    df["resa_kwh_per_kwp"] = df["produzione_mwh"] * 1000 / kwp
    df["condivisa_su_produzione_pct"] = 100 * df["condivisa_mwh"] / df["produzione_mwh"]
    df["condivisa_su_consumi_pct"] = 100 * df["condivisa_mwh"] / df["consumi_soci_attivi_mwh"]
    df["co2_evitata_produzione_t"] = df["produzione_mwh"] * p["fattore_co2_kg_kwh"]  # KPI di comunità (§3.6)
    df["co2_evitata_condivisa_t"] = df["condivisa_mwh"] * p["fattore_co2_kg_kwh"]    # somma dei soci
    # Controllo: l'incentivo deve essere condivisa x (tariffa + valorizzazione), a meno degli arrotondamenti
    df["controllo_incentivo_eur"] = df["incentivo_eur"] - df["condivisa_mwh"] * 1000 * (
        p["tariffa_premio_eur_kwh"] + p["valorizzazione_arera_eur_kwh"])
    return df


def soci(t: dict) -> pd.DataFrame:
    """Per esercizio e tipo: soci, incentivo medio e incentivo rispetto alla bolletta.

    Le medie usano solo i soci presenti per tutti i mesi dell'esercizio nei dati (soci "interi"),
    così un socio arrivato a settembre non abbassa la media.
    """
    rip = t["ripartizione_mensile"].assign(es=lambda d: esercizio(d["mese"]))
    bol = t["bolletta"].assign(es=lambda d: esercizio(d["mese"]))
    mesi_es = bol.groupby("es")["mese"].nunique()  # mesi presenti nei dati per esercizio
    per_socio = rip.groupby(["es", "socio_id"]).agg(mesi=("mese", "nunique"), incentivo=("incentivo_eur", "sum"),
                                                     condivisi=("kwh_condivisi", "sum")).reset_index()
    per_socio = per_socio.merge(bol.groupby(["es", "socio_id"])["importo_eur"].sum().reset_index(), on=["es", "socio_id"])
    # la bolletta conta solo i mesi in cui il socio è nella CER, come l'incentivo
    bol_attiva = bol.merge(rip[["socio_id", "mese"]], on=["socio_id", "mese"])
    per_socio = per_socio.drop(columns="importo_eur").merge(
        bol_attiva.groupby(["es", "socio_id"])["importo_eur"].sum().reset_index(), on=["es", "socio_id"])
    per_socio = per_socio.merge(t["socio"][["id", "tipo"]], left_on="socio_id", right_on="id")
    per_socio["intero"] = per_socio["mesi"] == per_socio["es"].map(mesi_es)

    righe = []
    for (es, tipo), g in per_socio.groupby(["es", "tipo"]):
        interi = g[g["intero"]]
        righe.append({
            "esercizio": es, "tipo": tipo, "soci_attivi": len(g), "soci_interi": len(interi),
            "incentivo_tot_eur": g["incentivo"].sum(),
            "incentivo_medio_socio_intero_eur": interi["incentivo"].mean() if len(interi) else np.nan,
            "condivisi_medio_socio_intero_kwh": interi["condivisi"].mean() if len(interi) else np.nan,
            "incentivo_su_bolletta_pct": 100 * interi["incentivo"].sum() / interi["importo_eur"].sum() if len(interi) else np.nan,
        })
    return pd.DataFrame(righe)


def anomalie(t: dict) -> pd.DataFrame:
    """kWh persi stimati = previsione (formula senza anomalie) - produzione, nelle finestre vere."""
    prod = t["produzione_oraria"].merge(t["previsione_produzione"], on=["impianto_id", "ts"])
    righe = []
    for _, a in t["anomalie_vere"].iterrows():
        f = prod[(prod["impianto_id"] == a["impianto_id"]) & (prod["ts"] >= a["inizio"]) & (prod["ts"] < a["fine"])]
        righe.append({"esercizio": esercizio(pd.Series([a["inizio"]])).iloc[0], "tipo": a["tipo"],
                      "ore": len(f), "kwh_persi": (f["kwh_previsti"] - f["kwh"]).clip(lower=0).sum()})
    df = pd.DataFrame(righe)
    return df.groupby(["esercizio", "tipo"]).agg(episodi_righe=("tipo", "size"), ore=("ore", "sum"),
                                                 kwh_persi=("kwh_persi", "sum")).reset_index()


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--cartella", default="esempi")
    ap.add_argument("--salva", default=None, help="file markdown in cui salvare le tabelle")
    arg = ap.parse_args()
    t = carica(DATA / arg.cartella)

    e, s, a = energia(t), soci(t), anomalie(t)
    parti = [
        f"# Numeri UnderTheSun ({arg.cartella})",
        f"Parametri: tariffa {t['p']['tariffa_premio_eur_kwh']} + valorizzazione {t['p']['valorizzazione_arera_eur_kwh']} €/kWh, "
        f"CO2 {t['p']['fattore_co2_kg_kwh']} kg/kWh. Esercizi nov-ott, mesi in UTC.",
        "## Energia, incentivi e CO2 della comunità", tabella(e.round(1).T, indice=True),
        "## Per tipo di socio (medie sui soci presenti tutto l'esercizio)", tabella(s.round(1)),
        "## Anomalie iniettate (kWh persi rispetto alla formula senza anomalie)", tabella(a.round(1)),
        "Nota: anomalie_vere conta la neve con una riga per giorno, quindi 'episodi_righe' non è il numero di episodi.",
    ]
    testo = "\n\n".join(parti)
    print(testo)
    if arg.salva:
        (DATA / arg.salva).write_text(testo + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
