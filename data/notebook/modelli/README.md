# Modelli di previsione e rilevamento anomalie (team dati)

Pipeline di Cecilia Montebello. Sono cinque notebook Colab da lanciare in ordine. Partono dal dataset completo v1 e preparano i file che `data/batch/scrivi_previsioni.py` scrive nel database (US-06, US-07, US-11).

| Notebook | Cosa fa | Uscite principali (in `CARTELLA_DATI/pulito/`) |
|---|---|---|
| `step_a_esplorazione_pulizia` | Controlla le serie e trova le ore anomale della produzione (reale < 85% dell'attesa). Le raggruppa in episodi e le classifica (guasto, stringa, sporcizia, neve). `anomalie_vere.csv` serve solo per il voto finale | `produzione_pulita.csv`, `anomalia.csv`, `valutazione_anomalie.csv` |
| `step_b_meteo_futuro` | Meteo del futuro: climatologia 2015–2025 (anno tipico + 11 scenari). Con una data di inizio passata usa solo la climatologia | `meteo_futuro.csv`, `meteo_scenari.parquet` |
| `step_c_modelli_previsioni` | Produzione = formula fisica × k; consumi = profilo recente + stagionalità. Backtest contro le baseline | previsioni orarie, `risultati_backtest.csv` |
| `step_d_risparmio` | Energia condivisa, incentivo e CO2 previsti per socio e per comunità (regola della guida §3.6) | previsioni per settimana e mese |
| `step_e_database` | 71 controlli; prepara una cartella con un CSV per tabella + `manifest.json` + `LEGGIMI.txt` | `pulito/db/` |

## Come si lanciano

- **Su Colab** (come sono stati scritti): la cartella dati è quella del Drive condiviso. Si esegue *Runtime → Esegui tutto*, da A a E.
- **In locale**: impostare la variabile d'ambiente `CARTELLA_DATI` sulla cartella con i CSV del dataset completo (per esempio `data/output`), poi eseguire i notebook in ordine con Jupyter. Lo step B scarica il meteo storico da Open-Meteo la prima volta (`cache_meteo/`).

## Scelte fissate (Issue #19)

- Le previsioni partono dall'**1/11/2026 00:00 UTC** ("oggi" della demo), per 90 giorni, solo con la climatologia.
- Le settimane partono dal giorno di inizio della previsione; i mesi sono quelli di calendario in UTC.
- Le anomalie finite **prima dell'1/9/2026** sono `chiusa`, le più recenti `aperta`.
- I mesi previsti **non** vanno in `ripartizione_mensile`.

## Risultati sul dataset completo (14/12/2026)

| Grandezza | Modello | Errore sul totale (7 giorni / 28 giorni) | Baseline |
|---|---|---|---|
| Produzione | formula × k, meteo medio storico | 12,8% / 7,7% | 16,6% / 15,7% (profilo dell'ultima settimana) |
| Consumi | profilo + stagionalità | 4,6% / 5,3% | 5,0% / 7,3% (ripeti l'ultima settimana) |

Sono 103 finestre di prova da 7 giorni e 100 da 28. Con il meteo vero la produzione ha un errore dello 0,9%, ma non va citato: i dati sono generati con la stessa formula.

Anomalie trovate contro `anomalie_vere.csv`: guasto 9 su 10, stringa 4 su 4, sporcizia 5 su 5, neve 22 su 22. Nessuna segnalata per sbaglio.

## I file generati

I CSV di `pulito/db/` **non vanno su Git**: `previsione_consumo.csv` pesa circa 16 MB. Si condividono come zip sul Drive del gruppo, come il dataset. Per scriverli nel database vedi `data/batch/scrivi_previsioni.py`: prima la prova, poi `--scrivi`.
