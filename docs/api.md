# UnderTheSun — contratto API

> Versione del SAL 1 (lun 23 nov 2026), base per lo Sprint 1: i WSA sviluppano sui dati di esempio con queste stesse forme di risposta.
> Ogni modifica passa da una PR rivista da WSA e team dati.

## Convenzioni

| Tema | Regola |
|---|---|
| Base URL | `/api` |
| Formato | JSON, campi in `snake_case` |
| Autenticazione | `POST /api/auth/login` restituisce un JWT; le altre chiamate usano `Authorization: Bearer <token>` |
| Date e ore | ISO 8601 in **UTC** (`2026-03-12T10:00:00Z`). Il frontend converte in ora italiana. Le serie orarie in UTC evitano i problemi del cambio ora legale (giorni di 23 e 25 ore) |
| Unità | energia in `kwh`, CO2 in `kg`, soldi in `eur`, potenza in `kwp` (il suffisso è nel nome del campo) |
| Periodi | query `da` e `a` (date `YYYY-MM-DD`, `a` esclusa), `granularita` = `ora` \| `giorno` \| `mese` |
| Paginazione | `?pagina=1&per_pagina=50` → `{ "dati": [...], "totale": 123 }` |
| Errori | status HTTP corretto + `{ "errore": { "codice": "NON_TROVATO", "messaggio": "..." } }` |

## Ruoli

| Ruolo | Può vedere |
|---|---|
| `socio` | solo i propri dati (`/api/me/...`) |
| `operatore` | impianti, anomalie, segnalazioni, KPI aggregati; **non** i consumi dei singoli soci |
| `admin` | tutto, inclusi i dati dei singoli soci |

## Endpoint

### Auth

| Metodo | Percorso | Ruolo | Note |
|---|---|---|---|
| POST | `/api/auth/login` | pubblico | `{ email, password }` |
| GET | `/api/auth/me` | tutti | utente corrente |

```jsonc
// POST /api/auth/login → 200
{
  "token": "eyJhbGciOi...",
  "utente": { "id": 7, "email": "rossi@example.com", "ruolo": "socio", "socio_id": 42 }
}
```

### Area socio

| Metodo | Percorso | Note |
|---|---|---|
| GET | `/api/me/riepilogo?anno=2026` | totali e dettaglio mensile |
| GET | `/api/me/consumi?da=&a=&granularita=` | serie dei consumi, reali + previsti |
| POST | `/api/me/simulazione` | simulatore di risparmio (calcolo al volo, non salva) |
| GET | `/api/me/bollette?anno=2026` | storico delle mie bollette, mese per mese (US-16) |
| GET | `/api/me/segnalazioni` | le mie segnalazioni |
| POST | `/api/me/segnalazioni` | nuova segnalazione, classificata dall'LLM |

```jsonc
// GET /api/me/riepilogo?anno=2026 → 200
{
  "anno": 2026,
  "kwh_consumati": 2710.4,
  "kwh_condivisi": 812.9,
  "incentivo_eur": 97.55,
  "co2_evitata_kg": 336.0,
  "mesi": [
    { "mese": "2026-01", "kwh_consumati": 260.1, "kwh_condivisi": 31.2, "incentivo_eur": 3.74, "co2_evitata_kg": 12.9 }
  ]
}
```
> I valori numerici sono di forma, non realistici. CO2 del socio = `kwh_condivisi` × `fattore_co2_kg_kwh` (tabella `parametro`, 0,4133 kg/kWh, ISPRA): il batch la scrive già in `ripartizione_mensile`.
> `anno` è facoltativo (default: l'anno in corso) e deve essere tra 2000 e 2100, altrimenti 400. Mesi in UTC. `kwh_consumati` conta solo le ore da `data_adesione` del socio in poi (il mese di adesione è parziale, i mesi precedenti non compaiono). Un mese compare se ha consumi o ripartizione; `kwh_condivisi`, `incentivo_eur` e `co2_evitata_kg` sono `null` nei mesi che il batch non ha ancora calcolato (e nei totali, se nessun mese è calcolato).

```jsonc
// GET /api/me/consumi?da=2026-03-01&a=2026-03-02&granularita=ora → 200
[
  { "ts": "2026-03-01T00:00:00Z", "kwh": 0.21, "kwh_previsti": 0.23 },
  { "ts": "2026-03-01T01:00:00Z", "kwh": 0.18, "kwh_previsti": 0.17 }
]
```
> `kwh_previsti` viene da `previsione_consumo` ed è `null` dove il batch non ha ancora calcolato la previsione.
> `da` e `a` sono obbligatori (`AAAA-MM-GG`, mezzanotte UTC, `a` esclusa). `granularita` è `ora`, `giorno` o `mese` (default `giorno`); intervallo massimo 31 giorni con `ora`, 731 con `giorno` e `mese`, altrimenti 400. `ts` è l'inizio dell'ora, del giorno o del mese in UTC; con `mese` e un `da` a metà mese il primo mese è parziale. Contano solo le ore da `data_adesione` in poi, come nel riepilogo. Un periodo compare se ha consumi o previsioni: `kwh` è `null` dove c'è solo la previsione (ore future). Valori arrotondati a 2 decimali.

```jsonc
// POST /api/me/simulazione
// input: tutti i campi opzionali; se mancano si usano i dati reali del socio
{
  "consumo_annuo_kwh": 3200,
  "quota_spostata_ore_diurne_pct": 20
}
// → 200
{
  "kwh_condivisi_stimati": 1010.0,
  "incentivo_eur_stimato": 121.2,
  "co2_evitata_kg_stimata": 0.0,
  "confronto_attuale": { "kwh_condivisi": 812.9, "incentivo_eur": 97.55 }
}
```
> Input e formula del simulatore **da definire con il team dati** (vedi team-dati.md, "Calcolo CER").

```jsonc
// GET /api/me/bollette?anno=2026 → 200
{
  "anno": 2026,
  "anni_disponibili": [2024, 2025, 2026],
  "kwh": 1312.4,
  "importo_eur": 460.65,
  "bollette": [
    { "mese": "2026-01", "kwh": 149.3, "importo_eur": 52.40 },
    { "mese": "2026-02", "kwh": 128.8, "importo_eur": 45.21 }
  ]
}
```
> - Viene dalla tabella `bolletta`: è la **fotografia dei documenti emessi**, quindi `kwh` e `importo_eur` non si ricalcolano dai consumi né dai prezzi attuali.
> - `anno` è facoltativo (default 2026, l'anno della demo) e segue le regole del riepilogo: tra 2000 e 2100, altrimenti 400. Mesi in UTC, dal più vecchio al più recente; `mese` è nel formato `AAAA-MM`.
> - `anni_disponibili` elenca, in ordine crescente, gli anni in cui il socio ha almeno una bolletta: serve al selettore dell'anno nella pagina. È vuoto se il socio non ha bollette.
> - Compaiono **tutte** le bollette del socio, anche quelle dei mesi prima della `data_adesione`: sono bollette del suo fornitore, non della comunità. Nel dataset completo ogni socio ha 24 mesi (nov 2024 – ott 2026).
> - `kwh` e `importo_eur` in cima sono i totali dell'anno, calcolati sui valori non arrotondati: `kwh` a 1 decimale, `importo_eur` a 2. Un anno senza bollette dà `bollette: []` e totali a 0.

```jsonc
// POST /api/me/segnalazioni
{ "testo": "Da ieri l'app non mostra più i consumi di marzo", "impianto_id": null }
// → 201
{
  "id": 318, "ts": "2026-11-06T15:02:11Z", "canale": "portale",
  "testo": "Da ieri l'app non mostra più i consumi di marzo",
  "categoria": null, "urgenza": null, "stato": "aperta", "impianto_id": null
}
```
> - **Il 201 arriva subito, senza classificazione**: `categoria` e `urgenza` sono sempre `null` nella risposta. L'LLM classifica in sottofondo (di solito in pochi secondi) e il risultato si vede col `GET`. L'interfaccia mostra «Segnalazione registrata» e il badge «In attesa di classificazione».
> - `testo` è obbligatorio: dopo aver tolto gli spazi ai bordi (`trim`) deve avere da 1 a 2000 caratteri, altrimenti 400.
> - `impianto_id` è facoltativo: se presente deve essere un intero positivo che corrisponde a un impianto esistente. Stringa, decimale, 0, negativo o impianto inesistente → 400 (mai 500). Se il socio non lo indica, il valore proposto dall'LLM (se c'è) finisce in `impianto_id` quando arriva la classificazione; se lo indica, resta il suo.
> - Se l'LLM non risponde, è troppo lento (oltre 20 s) o risponde in modo non valido, la segnalazione resta con `categoria` e `urgenza` a `null` (riclassificazione successiva con `npm run classifica`). Il `POST` non ne risente.
> - **Massimo 5 segnalazioni all'ora per socio** (`SEGNALAZIONI_MAX_ORA` nel `.env`): contano quelle dal portale negli ultimi 60 minuti. Oltre → **429** `TROPPE_RICHIESTE` con l'intestazione `Retry-After` (secondi prima che la più vecchia esca dalla finestra); la segnalazione non si salva e l'LLM non si chiama. L'interfaccia mostra il `messaggio` e non riprova da sola.
> - Le risposte al socio non contengono mai le colonne `*_llm` (`categoria_llm`, `urgenza_llm`, `impianto_id_llm`).
>
> ```jsonc
> // GET /api/me/segnalazioni → 200 (solo le mie, dalla più recente)
> [
>   { "id": 318, "ts": "2026-11-06T15:02:11Z", "canale": "portale",
>     "testo": "Da ieri l'app non mostra più i consumi di marzo",
>     "categoria": "informazioni", "urgenza": "bassa", "stato": "aperta", "impianto_id": null }
> ]
> ```
> `GET` è ordinato dalla più recente alla meno recente. **`categoria` e `urgenza` a `null` = in attesa di classificazione** (non è un errore: l'interfaccia mostra «In attesa di classificazione»). Vedi [llm.md](llm.md).

### Impianti e anomalie (operatore, admin)

| Metodo | Percorso | Note |
|---|---|---|
| GET | `/api/impianti` | elenco con stato sintetico |
| GET | `/api/impianti/:id` | dettaglio |
| GET | `/api/impianti/:id/produzione?da=&a=&granularita=` | produzione reale + prevista |
| GET | `/api/anomalie?impianto_id=&da=&a=&tipo=&stato=` | anomalie rilevate |
| PATCH | `/api/anomalie/:id` | `{ stato }` — l'operatore chiude l'anomalia dopo l'intervento |

```jsonc
// GET /api/impianti → 200
[
  { "id": 3, "nome": "Tetto scuola Pinerolo", "comune": "Pinerolo", "lat": 44.88, "lon": 7.35,
    "kwp": 180.0, "data_attivazione": "2024-04-01", "anomalie_aperte": 1 }
]
```

```jsonc
// GET /api/impianti/3/produzione?da=2026-06-01&a=2026-06-02&granularita=ora → 200
[
  { "ts": "2026-06-01T10:00:00Z", "kwh": 121.4, "kwh_previsti": 124.0 },
  { "ts": "2026-06-01T11:00:00Z", "kwh": 3.1,   "kwh_previsti": 129.8 }
]
```

```jsonc
// GET /api/anomalie?impianto_id=3 → 200
[
  { "id": 55, "impianto_id": 3, "inizio": "2026-06-01T11:00:00Z", "fine": "2026-06-01T15:00:00Z",
    "tipo": "guasto", "score": 0.97, "stato": "aperta" }
]
```
> `tipo` può essere `null` (il modello rileva lo scarto ma non sempre la causa); `fine` è `null` se l'anomalia è ancora in corso.

### Segnalazioni (operatore, admin)

| Metodo | Percorso | Note |
|---|---|---|
| GET | `/api/segnalazioni?stato=&categoria=&urgenza=&pagina=` | coda, ordinata per urgenza poi data |
| GET | `/api/segnalazioni/:id` | dettaglio |
| PATCH | `/api/segnalazioni/:id` | `{ stato?, categoria?, urgenza?, impianto_id? }` — l'operatore può correggere l'LLM |

> Le correzioni dell'operatore sono preziose per il team dati: misurano quanto sbaglia la classificazione. Per questo il PATCH modifica solo `categoria`/`urgenza`/`impianto_id`; `categoria_llm`/`urgenza_llm`/`impianto_id_llm` restano quelle originali e si vedono nelle risposte di operatore e admin (non in quelle del socio).

### Comunità e soci

| Metodo | Percorso | Ruolo | Note |
|---|---|---|---|
| GET | `/api/comunita/kpi?anno=` | operatore, admin | KPI aggregati |
| GET | `/api/comunita/energia?da=&a=&granularita=` | operatore, admin | immessa, prelevata, condivisa |
| GET | `/api/soci?pagina=` | admin | elenco soci |
| GET | `/api/soci/:id/riepilogo?anno=` | admin | stessa forma di `/api/me/riepilogo` |

```jsonc
// GET /api/comunita/kpi?anno=2026 → 200
{
  "anno": 2026, "soci": 240, "impianti": 8, "kwp_totali": 950.0,
  "kwh_prodotti": 1100000.0, "kwh_condivisi": 640000.0,
  "incentivo_eur": 76800.0, "co2_evitata_kg": 454630.0,
  "anomalie_aperte": 2, "segnalazioni_aperte": 17
}
```
> **CO2 della comunità** (decisione del team dati, #19): `co2_evitata_kg` = `kwh_prodotti` (produzione totale degli impianti nell'anno) × `fattore_co2_kg_kwh`, **non** la somma della CO2 dei soci in `ripartizione_mensile`: tutta l'energia rinnovabile prodotta evita emissioni, non solo quella condivisa. Gli altri totali (`kwh_condivisi`, `incentivo_eur`) restano la somma dei soci. Energia, incentivo e CO2 si riferiscono all'anno solare `anno` (1 gen – 31 dic, UTC); `soci`, `impianti`, `kwp_totali`, `anomalie_aperte` e `segnalazioni_aperte` sono lo stato attuale. Per confronto, sull'esercizio nov 2025 – ott 2026 del dataset completo la regola dà circa 508 t invece delle 220 della somma dei soci.

```jsonc
// GET /api/comunita/energia?da=2026-06-01&a=2026-06-02&granularita=ora → 200
[
  { "ts": "2026-06-01T10:00:00Z", "kwh_immessi": 610.2, "kwh_prelevati": 380.5, "kwh_condivisi": 380.5 }
]
```

### Assemblee (admin)

| Metodo | Percorso | Note |
|---|---|---|
| GET | `/api/verbali` | elenco con sintesi |
| GET | `/api/verbali/:id` | testo completo + sintesi |

```jsonc
// GET /api/verbali → 200
[ { "id": 4, "data_assemblea": "2026-04-18", "sintesi": "Approvato il bilancio 2025; ..." } ]
```

## Fuori da questa bozza

Registrazione soci, recupero password, gestione impianti da interfaccia (CRUD), notifiche. Si aggiungono solo se avanza tempo.
