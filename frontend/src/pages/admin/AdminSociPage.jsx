import { useEffect, useState } from 'react'
import { ArrowLeft, Euro, Leaf, PlugZap, Zap } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import KpiCard from '../../components/KpiCard'
import Panel from '../../components/Panel'
import sociService from '../../services/sociService'
import { formatCurrency, formatNumber, formatShortDate } from '../../utils/formatters'

const ANNO_DEMO = 2026
const dimensionePagina = 50
const tipi = [['', 'Tutti'], ['famiglia', 'Famiglie'], ['impresa', 'Imprese'], ['ente', 'Enti']]
const nomeTipo = { famiglia: 'Famiglia', impresa: 'Impresa', ente: 'Ente' }

const classePulsante = 'h-9 rounded-lg border border-border px-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

const messaggioErrore = (errore, fallback) => {
  if (errore?.status === 403) return 'Non hai i permessi per vedere i soci.'
  return errore?.message || fallback
}

// '2026-01' → 'gennaio 2026'. I mesi del contratto sono in UTC.
const nomeMese = (mese) => {
  const [anno, numero] = mese.split('-').map(Number)
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'UTC', month: 'long', year: 'numeric' })
    .format(new Date(Date.UTC(anno, numero - 1, 1)))
}

// null = il batch non ha ancora calcolato il mese: "—", non 0.
const seCalcolato = (valore, formatta) => (valore == null ? '—' : formatta(valore))

// Dall'anno di adesione a quello della demo, dal più recente.
const anniDelSocio = (socio) => {
  const primo = Math.min(Number(socio.data_adesione.slice(0, 4)), ANNO_DEMO)
  return Array.from({ length: ANNO_DEMO - primo + 1 }, (_, i) => ANNO_DEMO - i)
}

// Dettaglio di un socio: GET /api/soci/:id/riepilogo?anno=
function DettaglioSocio({ socio, onIndietro }) {
  const [anno, setAnno] = useState(ANNO_DEMO)
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true

    sociService.riepilogo(socio.id, anno)
      .then((risposta) => {
        if (attivo) setDati(risposta)
      })
      .catch((requestError) => {
        if (attivo) setErrore(messaggioErrore(requestError, 'Impossibile caricare il dettaglio del socio.'))
      })
      .finally(() => {
        if (attivo) setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [socio.id, anno, tentativo])

  const cambiaAnno = (valore) => {
    setCaricamento(true)
    setErrore('')
    setAnno(valore)
  }

  const ricarica = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  const pronto = !caricamento && !errore && dati

  return (
    <div className="space-y-6">
      <button type="button" autoFocus onClick={onIndietro} className={`inline-flex items-center gap-2 ${classePulsante}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Torna all'elenco
      </button>

      <Panel
        eyebrow={`Socio #${socio.id}`}
        title={socio.nome}
        action={
          <label className="grid min-w-28 gap-1.5 text-xs font-semibold text-muted-foreground">
            Anno
            <select
              value={anno}
              onChange={(event) => cambiaAnno(Number(event.target.value))}
              disabled={caricamento}
              className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground disabled:opacity-60"
            >
              {anniDelSocio(socio).map((valore) => <option key={valore} value={valore}>{valore}</option>)}
            </select>
          </label>
        }
      >
        <p className="text-sm text-muted-foreground">
          {nomeTipo[socio.tipo] ?? socio.tipo} · {socio.comune} · nella comunità dal {formatShortDate(socio.data_adesione)}
        </p>
      </Panel>

      {errore && <ErrorState message={errore} onRetry={ricarica} />}
      {caricamento && <LoadingState message="Caricamento dettaglio…" />}
      {pronto && dati.mesi.length === 0 && <EmptyState message={`Nessun dato per il ${dati.anno}.`} />}

      {pronto && dati.mesi.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="kWh consumati" value={dati.kwh_consumati} helper="Dall'adesione in poi" tone="slate" icon={PlugZap} />
            <KpiCard label="kWh condivisi" value={dati.kwh_condivisi} helper="Quota del socio" tone="green" icon={Zap} />
            <KpiCard label="Incentivo €" value={dati.incentivo_eur} helper={`Maturato nel ${dati.anno}`} tone="sun" icon={Euro} format="eur" />
            <KpiCard label="CO2 evitata (kg)" value={dati.co2_evitata_kg} helper="Sull'energia condivisa" tone="green" icon={Leaf} />
          </div>

          <Panel eyebrow={`Riepilogo ${dati.anno}`} title="Mese per mese">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Riepilogo mensile di {socio.nome} nel {dati.anno}</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="py-2 pr-4 font-semibold">Mese</th>
                    <th scope="col" className="py-2 pr-4 text-right font-semibold">kWh consumati</th>
                    <th scope="col" className="py-2 pr-4 text-right font-semibold">kWh condivisi</th>
                    <th scope="col" className="py-2 pr-4 text-right font-semibold">Incentivo</th>
                    <th scope="col" className="py-2 text-right font-semibold">CO2 (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  {dati.mesi.map((m) => (
                    <tr key={m.mese} className="border-b border-border/60 tabular-nums text-muted-foreground last:border-0">
                      <th scope="row" className="py-2.5 pr-4 text-left font-medium capitalize text-foreground">{nomeMese(m.mese)}</th>
                      <td className="py-2.5 pr-4 text-right">{formatNumber(m.kwh_consumati, 1)}</td>
                      <td className="py-2.5 pr-4 text-right">{seCalcolato(m.kwh_condivisi, (v) => formatNumber(v, 1))}</td>
                      <td className="py-2.5 pr-4 text-right">{seCalcolato(m.incentivo_eur, formatCurrency)}</td>
                      <td className="py-2.5 text-right">{seCalcolato(m.co2_evitata_kg, (v) => formatNumber(v, 1))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}

// Soci della comunità (US-17): GET /api/soci?tipo=&pagina=
export default function AdminSociPage() {
  const [tipo, setTipo] = useState('')
  const [pagina, setPagina] = useState(1)
  const [soci, setSoci] = useState([])
  const [totale, setTotale] = useState(0)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)
  const [scelto, setScelto] = useState(null)

  useEffect(() => {
    let attivo = true

    sociService.elenco({ tipo, pagina })
      .then((risposta) => {
        if (!attivo) return
        setSoci(risposta.dati)
        setTotale(risposta.totale)
      })
      .catch((requestError) => {
        if (attivo) setErrore(messaggioErrore(requestError, 'Impossibile caricare i soci.'))
      })
      .finally(() => {
        if (attivo) setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [tipo, pagina, tentativo])

  const cambiaTipo = (valore) => {
    if (valore === tipo) return
    setCaricamento(true)
    setErrore('')
    setPagina(1)
    setTipo(valore)
  }

  const cambiaPagina = (valore) => {
    setCaricamento(true)
    setErrore('')
    setPagina(valore)
  }

  const ricarica = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  // Il dettaglio prende il posto dell'elenco: tornando indietro filtro e pagina restano.
  if (scelto) return <DettaglioSocio socio={scelto} onIndietro={() => setScelto(null)} />

  const pagine = Math.max(1, Math.ceil(totale / dimensionePagina))
  const pronto = !caricamento && !errore

  return (
    <div className="space-y-6">
      <Panel>
        <div role="group" aria-label="Filtra per tipo di socio" className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Tipo</span>
          {tipi.map(([chiave, testo]) => (
            <button
              key={chiave}
              type="button"
              aria-pressed={tipo === chiave}
              onClick={() => cambiaTipo(chiave)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tipo === chiave ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}
            >
              {testo}
            </button>
          ))}
        </div>
      </Panel>

      {errore && <ErrorState message={errore} onRetry={ricarica} />}
      {caricamento && <LoadingState message="Caricamento soci…" />}
      {pronto && soci.length === 0 && <EmptyState message="Nessun socio con questo filtro." />}

      {pronto && soci.length > 0 && (
        <Panel eyebrow="Comunità" title={`${totale} ${totale === 1 ? 'socio' : 'soci'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Elenco dei soci</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="py-2 pr-4 font-semibold">Nome</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Tipo</th>
                  <th scope="col" className="hidden sm:table-cell py-2 pr-4 font-semibold">Comune</th>
                  <th scope="col" className="hidden sm:table-cell py-2 pr-4 font-semibold">Adesione</th>
                  <th scope="col" className="py-2"><span className="sr-only">Azioni</span></th>
                </tr>
              </thead>
              <tbody>
                {soci.map((socio) => (
                  <tr key={socio.id} className="border-b border-border/60 text-muted-foreground last:border-0">
                    <th scope="row" className="py-2.5 pr-4 text-left font-medium text-foreground">{socio.nome}</th>
                    <td className="py-2.5 pr-4">{nomeTipo[socio.tipo] ?? socio.tipo}</td>
                    <td className="hidden sm:table-cell py-2.5 pr-4">{socio.comune}</td>
                    <td className="hidden sm:table-cell py-2.5 pr-4 tabular-nums">{formatShortDate(socio.data_adesione)}</td>
                    <td className="py-2.5 text-right">
                      <button type="button" aria-label={`Dettaglio di ${socio.nome}`} onClick={() => setScelto(socio)} className={classePulsante}>
                        Dettaglio
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagine > 1 && (
            <nav aria-label="Paginazione soci" className="mt-5 flex items-center justify-between gap-3">
              <button type="button" disabled={pagina === 1} onClick={() => cambiaPagina(pagina - 1)} className={classePulsante}>Precedente</button>
              <span className="text-sm tabular-nums text-muted-foreground">Pagina {pagina} di {pagine}</span>
              <button type="button" disabled={pagina >= pagine} onClick={() => cambiaPagina(pagina + 1)} className={classePulsante}>Successiva</button>
            </nav>
          )}
        </Panel>
      )}
    </div>
  )
}
