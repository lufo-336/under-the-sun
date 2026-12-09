"""Simulatore di risparmio: implementazione di riferimento (guida §3.6, api.md POST /api/me/simulazione).

Non va in produzione: il simulatore vero lo scrive Stefano nel backend (Node). Questo script
serve a due cose:
1. fissare la formula in modo che non ci siano dubbi;
2. calcolare risultati attesi su dati noti, da usare come test nel backend.

Uso (dalla cartella data/):
    python batch/simulatore_riferimento.py --cartella esempi --socio 1 --da 2026-06-01 --a 2026-07-01 --pct 20
    python batch/simulatore_riferimento.py --cartella output --socio 42 --da 2025-11-01 --a 2026-11-01 --consumo 3200 --pct 20
    python batch/simulatore_riferimento.py --cartella esempi --casi-prova      # tabella di casi per i test

Regole (proposta del team dati, 9/12):
- Periodo: gli ultimi 12 mesi completi prima di "oggi" (in demo oggi = 1/11/2026, quindi
  [2025-11-01, 2026-11-01) in UTC). Contano solo le ore dalla data di adesione del socio.
- consumo_annuo_kwh (facoltativo): il profilo orario reale del socio nel periodo viene
  riscalato perché la somma sia consumo_annuo_kwh x ore_attive / 8760, dove ore_attive sono
  le ore del periodo dalla sua adesione in poi. Per un socio attivo tutti i 12 mesi la somma è
  esattamente consumo_annuo_kwh; per uno iscritto da 6 mesi è circa la metà. Se manca, si
  usano i consumi reali.
- quota_spostata_ore_diurne_pct (facoltativo, 0-100, default 0): per ogni giorno in ora
  italiana, quella percentuale dell'energia delle ore 19-23 e 0-7 si toglie e si aggiunge,
  in parti uguali, alle 6 ore 10, 11, 12, 13, 14, 15 dello stesso giorno. Le ore 8-9 e
  16-18 non cambiano. L'energia totale del socio resta uguale.
  Un giorno senza nessuna ora 10-15 dentro il periodo (succede solo ai bordi) non si sposta.
- I consumi degli altri soci e la produzione non cambiano. Poi si rifà il calcolo del §3.6:
      prelevati'(h) = prelevati(h) - c_socio(h) + c_socio'(h)
      condivisi'(h) = min(immessi(h), prelevati'(h))
      quota'(h)     = condivisi'(h) * c_socio'(h) / prelevati'(h)    (0 se prelevati' = 0)
- Uscita: kwh_condivisi_stimati = somma delle quote'; incentivo = kwh x (tariffa premio +
  valorizzazione ARERA); CO2 = kwh x fattore. confronto_attuale è lo stesso calcolo con
  i consumi reali, e deve coincidere con la somma di ripartizione_mensile nel periodo.
- Arrotondamenti come nel riepilogo: kWh e kg a 1 decimale, euro a 2.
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
ORE_NOTTE = [19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7]
ORE_GIORNO = [10, 11, 12, 13, 14, 15]
FUSO = "Europe/Rome"


def carica(cartella: Path) -> dict:
    leggi = lambda nome: pd.read_csv(cartella / f"{nome}.csv")
    t = {n: leggi(n) for n in ["socio", "consumo_orario", "produzione_oraria", "parametro", "ripartizione_mensile"]}
    for n in ["consumo_orario", "produzione_oraria"]:
        t[n]["ts"] = pd.to_datetime(t[n]["ts"], utc=True)
    t["socio"]["inizio"] = pd.to_datetime(t["socio"]["data_adesione"], utc=True)
    t["parametri"] = dict(zip(t["parametro"]["chiave"], t["parametro"]["valore"]))
    return t


def serie_comunita(t: dict, da: str, a: str):
    """immessi(h), prelevati(h) e consumi attivi per socio nel periodo [da, a)."""
    inizio, fine = pd.Timestamp(da, tz="UTC"), pd.Timestamp(a, tz="UTC")
    c = t["consumo_orario"]
    c = c[(c["ts"] >= inizio) & (c["ts"] < fine)].merge(t["socio"][["id", "inizio"]], left_on="socio_id", right_on="id")
    c = c[c["ts"] >= c["inizio"]]  # un socio conta dalle 00:00 UTC del giorno di adesione
    p = t["produzione_oraria"]
    p = p[(p["ts"] >= inizio) & (p["ts"] < fine)]
    ore = pd.date_range(inizio, fine, freq="h", inclusive="left")
    immessi = p.groupby("ts")["kwh"].sum().reindex(ore, fill_value=0.0)
    prelevati = c.groupby("ts")["kwh"].sum().reindex(ore, fill_value=0.0)
    return ore, immessi, prelevati, c


def sposta(consumo: pd.Series, pct: float) -> pd.Series:
    """Sposta pct% dell'energia delle ore 19-7 (ora italiana) alle ore 10-15 dello stesso giorno."""
    if pct == 0:
        return consumo.copy()
    locale = consumo.index.tz_convert(FUSO)
    df = pd.DataFrame({"kwh": consumo.to_numpy(), "giorno": locale.date, "ora": locale.hour}, index=consumo.index)
    notte = df["ora"].isin(ORE_NOTTE)
    finestra = df["ora"].isin(ORE_GIORNO)
    ore_finestra = df[finestra].groupby("giorno").size()
    spostabile = df["giorno"].map(ore_finestra).fillna(0) > 0  # giorni con almeno un'ora 10-15 nel periodo
    tolto = df["kwh"].where(notte & spostabile, 0.0) * pct / 100
    per_giorno = tolto.groupby(df["giorno"]).sum()
    aggiunto = (df["giorno"].map(per_giorno) / df["giorno"].map(ore_finestra)).where(finestra, 0.0).fillna(0.0)
    return df["kwh"] - tolto + aggiunto


def condivisi_socio(immessi, prelevati, vecchio, nuovo) -> float:
    prel = prelevati - vecchio + nuovo
    condivisi = np.minimum(immessi, prel)
    quota = (condivisi * nuovo / prel).where(prel > 0, 0.0)
    return float(quota.sum())


def simula(t: dict, socio_id: int, da: str, a: str, consumo_annuo_kwh=None, pct: float = 0.0) -> dict:
    if not 0 <= pct <= 100:
        raise ValueError("quota_spostata_ore_diurne_pct deve essere tra 0 e 100")
    ore, immessi, prelevati, c = serie_comunita(t, da, a)
    reale = c[c["socio_id"] == socio_id].set_index("ts")["kwh"].reindex(ore, fill_value=0.0)
    if reale.sum() == 0:
        raise ValueError(f"socio {socio_id}: nessun consumo nel periodo")
    ore_attive = int(c[c["socio_id"] == socio_id]["ts"].nunique())
    obiettivo = consumo_annuo_kwh * ore_attive / 8760 if consumo_annuo_kwh else None
    nuovo = reale * (obiettivo / reale.sum()) if obiettivo else reale.copy()
    nuovo = sposta(nuovo, pct)

    p = t["parametri"]
    eur_kwh = p["tariffa_premio_eur_kwh"] + p["valorizzazione_arera_eur_kwh"]
    co2_kwh = p["fattore_co2_kg_kwh"]
    stimati = condivisi_socio(immessi, prelevati, reale, nuovo)
    attuali = condivisi_socio(immessi, prelevati, reale, reale)
    return {
        "kwh_condivisi_stimati": round(stimati, 1),
        "incentivo_eur_stimato": round(stimati * eur_kwh, 2),
        "co2_evitata_kg_stimata": round(stimati * co2_kwh, 1),
        "confronto_attuale": {"kwh_condivisi": round(attuali, 1), "incentivo_eur": round(attuali * eur_kwh, 2)},
        "_controllo": {
            "consumo_periodo_kwh": round(float(reale.sum()), 1),
            "consumo_simulato_kwh": round(float(nuovo.sum()), 1),
            "ore_attive": ore_attive,
        },
    }


def controllo_ripartizione(t: dict, socio_id: int, da: str, a: str, attuali_kwh: float) -> float:
    """Differenza tra confronto_attuale e la somma di ripartizione_mensile nel periodo."""
    r = t["ripartizione_mensile"]
    r = r[(r["socio_id"] == socio_id) & (r["mese"] >= da) & (r["mese"] < a)]
    return round(attuali_kwh - r["kwh_condivisi"].sum(), 1)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--cartella", default="esempi", help="esempi (campione) oppure output (completo)")
    ap.add_argument("--socio", type=int)
    ap.add_argument("--da", default=None, help="inizio periodo AAAA-MM-GG (UTC)")
    ap.add_argument("--a", default=None, help="fine periodo esclusa AAAA-MM-GG (UTC)")
    ap.add_argument("--consumo", type=float, default=None, help="consumo_annuo_kwh")
    ap.add_argument("--pct", type=float, default=0.0, help="quota_spostata_ore_diurne_pct")
    ap.add_argument("--casi-prova", action="store_true", help="stampa una tabella di casi per i test del backend")
    arg = ap.parse_args()

    cartella = DATA / arg.cartella
    t = carica(cartella)
    if arg.da is None:  # periodo di default: campione = giugno 2026, completo = ultimi 12 mesi
        arg.da, arg.a = ("2026-06-01", "2026-07-01") if arg.cartella == "esempi" else ("2025-11-01", "2026-11-01")

    if arg.casi_prova:
        righe = []
        soci = t["socio"].sort_values("id")
        scelti = pd.concat([soci[soci["tipo"] == tipo].head(1) for tipo in ["famiglia", "impresa", "ente"]])
        for _, s in scelti.iterrows():
            for consumo, pct in [(None, 0), (None, 20), (None, 50), (3200, 20)]:
                r = simula(t, int(s["id"]), arg.da, arg.a, consumo, pct)
                righe.append({
                    "socio_id": s["id"], "tipo": s["tipo"], "consumo_annuo_kwh": consumo, "pct": pct,
                    **{k: v for k, v in r.items() if not k.startswith("_") and k != "confronto_attuale"},
                    "attuale_kwh": r["confronto_attuale"]["kwh_condivisi"],
                    "attuale_eur": r["confronto_attuale"]["incentivo_eur"],
                    "diff_ripartizione_kwh": controllo_ripartizione(t, int(s["id"]), arg.da, arg.a,
                                                                    r["confronto_attuale"]["kwh_condivisi"]),
                })
        print(f"Periodo [{arg.da}, {arg.a}) · cartella {arg.cartella}")
        print(tabella(pd.DataFrame(righe)))
        return

    r = simula(t, arg.socio, arg.da, arg.a, arg.consumo, arg.pct)
    print(r)
    print("differenza con ripartizione_mensile (kWh):",
          controllo_ripartizione(t, arg.socio, arg.da, arg.a, r["confronto_attuale"]["kwh_condivisi"]))


if __name__ == "__main__":
    main()
