import { useEffect, useMemo, useState } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { CheckCircle2, MapPin, Sun, TriangleAlert } from 'lucide-react'
import Panel from '../../components/Panel'
import StatusBadge from '../../components/StatusBadge'
import { anomalie as anomalieDemo, impiantoProductionSeries } from '../../mocks/mockData'
import impiantiService from '../../services/impiantiService'
import anomalieService from '../../services/anomalieService'
import { formatDateTime, formatShortDate } from '../../utils/formatters'

const badgeDatiEsempio = (
  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Dati di esempio</span>
)

const messaggioErrore = (errore, fallback = 'Impossibile caricare i dati.') => {
  if (errore?.status === 403) return 'Non hai i permessi per vedere questi dati.'
  if (errore?.status === 401) return 'Sessione scaduta: accedi di nuovo.'
  return errore?.message || fallback
}

const annoDemo = 2026

async function caricaProduzione(impiantoId, anno) {
  const parametriProduzione = {
    da: `${anno}-01-01`,
    a: `${anno + 1}-01-01`,
    granularita: 'giorno'
  }
  const serie = await impiantiService.produzione(impiantoId, parametriProduzione)
  if (!Array.isArray(serie)) {
    throw new Error('La risposta del server per la produzione non è valida.')
  }
  const conProduzione = serie.filter((punto) => punto.kwh != null)
  const base = conProduzione.length > 0 ? conProduzione : serie
  return base.slice(-30)
}

function health(openCount) {
  if (openCount === 0) return { label: 'Ottimo', style: 'bg-success-soft text-primary' }
  if (openCount <= 2) return { label: 'Attenzione', style: 'bg-accent-soft text-accent-strong' }
  return { label: 'Critico', style: 'bg-destructive-soft text-destructive-foreground' }
}

export default function OperatoreImpiantiPage() {
  const [impianti, setImpianti] = useState([])
  const [selectedImpiantoId, setSelectedImpiantoId] = useState('')
  const [selectedYear, setSelectedYear] = useState(annoDemo)
  const [anomalieState, setAnomalieState] = useState([])
  const [produzione, setProduzione] = useState([])
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [datiDemo, setDatiDemo] = useState(false)
  const [tentativo, setTentativo] = useState(0)
  const [tentativoDettaglio, setTentativoDettaglio] = useState(0)
  const [produzioneCaricamento, setProduzioneCaricamento] = useState(true)
  const [anomalieCaricamento, setAnomalieCaricamento] = useState(true)
  const [produzioneErrore, setProduzioneErrore] = useState('')
  const [anomalieErrore, setAnomalieErrore] = useState('')
  const [anomaliaInChiusura, setAnomaliaInChiusura] = useState(null)
  const [erroreChiusura, setErroreChiusura] = useState('')
  const [demoChiuse, setDemoChiuse] = useState([])

  useEffect(() => {
    let attivo = true

    impiantiService.elenco()
      .then(({ dati, demo }) => {
        if (!attivo) return
        setImpianti(dati)
        setDatiDemo(demo)
        setSelectedImpiantoId((corrente) => (
          dati.some((impianto) => Number(impianto.id) === Number(corrente))
            ? corrente
            : dati[0]?.id ?? ''
        ))
        setCaricamento(false)
      })
      .catch((requestError) => {
        if (!attivo) return
        setErrore(messaggioErrore(requestError, 'Impossibile caricare gli impianti.'))
        setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [tentativo])

  useEffect(() => {
    if (!selectedImpiantoId || datiDemo) return

    const impiantoId = Number(selectedImpiantoId)
    let attivo = true

    caricaProduzione(impiantoId, selectedYear)
      .then((serie) => {
        if (attivo) setProduzione(serie)
      })
      .catch((requestError) => {
        if (attivo) setProduzioneErrore(messaggioErrore(requestError, 'Impossibile caricare la produzione.'))
      })
      .finally(() => {
        if (attivo) setProduzioneCaricamento(false)
      })

    anomalieService.elenco({ impianto_id: impiantoId })
      .then((risposta) => {
        if (!attivo) return
        if (!Array.isArray(risposta)) {
          throw new Error('La risposta del server per le anomalie non è valida.')
        }
        setAnomalieState(risposta)
      })
      .catch((requestError) => {
        if (attivo) setAnomalieErrore(messaggioErrore(requestError, 'Impossibile caricare le anomalie.'))
      })
      .finally(() => {
        if (attivo) setAnomalieCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [selectedImpiantoId, selectedYear, datiDemo, tentativo, tentativoDettaglio])

  const ricaricaImpianti = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  const ricaricaDettaglio = () => {
    setProduzioneCaricamento(true)
    setAnomalieCaricamento(true)
    setProduzioneErrore('')
    setAnomalieErrore('')
    setErroreChiusura('')
    setTentativoDettaglio((corrente) => corrente + 1)
  }

  const selezionaImpianto = (impiantoId) => {
    setSelectedImpiantoId(impiantoId)
    setProduzione([])
    setAnomalieState([])
    setProduzioneErrore('')
    setAnomalieErrore('')
    setErroreChiusura('')
    if (!datiDemo) {
      setProduzioneCaricamento(true)
      setAnomalieCaricamento(true)
    }
  }

  const cambiaAnno = (nuovoAnno) => {
    if (nuovoAnno === selectedYear) return
    setProduzioneCaricamento(true)
    setProduzioneErrore('')
    setProduzione([])
    setSelectedYear(nuovoAnno)
  }

  const selectedImpianto = impianti.find((impianto) => Number(impianto.id) === Number(selectedImpiantoId)) ?? impianti[0]

  const produzioneMostrata = datiDemo
    ? impiantoProductionSeries[Number(selectedImpiantoId)] ?? []
    : produzione

  const anomalieMostrate = useMemo(
    () => (datiDemo
      ? anomalieDemo.map((item) => (demoChiuse.includes(item.id) ? { ...item, stato: 'chiusa' } : item))
      : anomalieState),
    [datiDemo, demoChiuse, anomalieState]
  )

  const produzioneCaricamentoVisibile = !datiDemo && produzioneCaricamento
  const anomalieCaricamentoVisibile = !datiDemo && anomalieCaricamento

  const impiantoAnomalie = useMemo(
    () => anomalieMostrate
      .filter((item) => Number(item.impianto_id) === Number(selectedImpiantoId))
      .sort((a, b) => {
        const order = { aperta: 0, in_corso: 1, chiusa: 2 }
        return (order[a.stato] ?? 3) - (order[b.stato] ?? 3)
      }),
    [anomalieMostrate, selectedImpiantoId]
  )

  const handleCloseAnomalia = async (anomalia) => {
    if (datiDemo) {
      setDemoChiuse((prev) => (prev.includes(anomalia.id) ? prev : [...prev, anomalia.id]))
      return
    }

    setAnomaliaInChiusura(anomalia.id)
    setErroreChiusura('')
    try {
      const aggiornata = await anomalieService.aggiornaStato(anomalia.id, 'chiusa')
      setAnomalieState((prev) => prev.map((item) => (item.id === aggiornata.id ? aggiornata : item)))
      if (anomalia.stato === 'aperta') {
        setImpianti((prev) => prev.map((impianto) => (
          Number(impianto.id) === Number(aggiornata.impianto_id)
            ? { ...impianto, anomalie_aperte: Math.max(0, Number(impianto.anomalie_aperte ?? 0) - 1) }
            : impianto
        )))
      }
    } catch (requestError) {
      setErroreChiusura(messaggioErrore(requestError, "Impossibile chiudere l'anomalia."))
    } finally {
      setAnomaliaInChiusura(null)
    }
  }

  if (caricamento) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-soft">
        Caricamento impianti…
      </div>
    )
  }

  if (errore) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{errore}</p>
        <button
          type="button"
          onClick={ricaricaImpianti}
          className="mt-4 h-10 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
        >
          Riprova
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {datiDemo && (
        <p role="status" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-strong">
          Elenco impianti di esempio: il backend non ha risposto.
        </p>
      )}

      {impianti.length === 0 && (
        <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-soft">
          Nessun impianto disponibile.
        </p>
      )}

      <div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-lg font-semibold">Impianti</h2>
          <div className="flex gap-2">
            <button
              onClick={() => cambiaAnno(2026)}
              className={`rounded-lg px-3 py-1 text-sm font-semibold transition ${selectedYear === 2026 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
            >
              2026
            </button>
            <button
              onClick={() => cambiaAnno(2025)}
              className={`rounded-lg px-3 py-1 text-sm font-semibold transition ${selectedYear === 2025 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
            >
              2025
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {selectedYear === annoDemo
            ? 'Anno attuale'
            : `Produzione e anomalie per l'anno ${selectedYear}`}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {impianti.map((impianto) => {
          const openCount = datiDemo
            ? anomalieMostrate.filter((item) => Number(item.impianto_id) === Number(impianto.id) && item.stato === 'aperta').length
            : Number(impianto.anomalie_aperte ?? 0)
          const state = health(openCount)
          return (
            <button
              key={impianto.id}
              type="button"
              onClick={() => selezionaImpianto(Number(impianto.id))}
              className={`min-w-0 rounded-2xl border bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:p-5 ${Number(selectedImpiantoId) === Number(impianto.id) ? 'border-primary ring-2 ring-primary/20' : 'border-border'}`}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <p className="truncate font-bold text-foreground">{impianto.nome}</p>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${state.style}`}>{state.label}</span>
              </div>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" aria-hidden="true" />{impianto.comune}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm tabular-nums">
                <span className="flex items-center gap-1.5 font-semibold text-foreground"><Sun className="h-4 w-4 text-accent" aria-hidden="true" />{impianto.kwp} kWp</span>
                <span className="flex items-center gap-1.5 text-muted-foreground"><TriangleAlert className="h-4 w-4" aria-hidden="true" />{openCount} anomalie aperte</span>
              </div>
            </button>
          )
        })}
      </div>

      {selectedImpianto && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel eyebrow="Produzione" title={selectedImpianto.nome} action={datiDemo ? badgeDatiEsempio : null}>
            {produzioneCaricamentoVisibile && (
              <p role="status" className="text-sm text-muted-foreground">Caricamento produzione…</p>
            )}

            {produzioneErrore && (
              <div className="rounded-xl border border-border p-4">
                <p role="alert" className="text-sm font-semibold text-destructive-foreground">{produzioneErrore}</p>
                <button
                  type="button"
                  onClick={ricaricaDettaglio}
                  className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
                >
                  Riprova
                </button>
              </div>
            )}

            {!produzioneCaricamentoVisibile && !produzioneErrore && produzioneMostrata.length === 0 && (
              <p className="text-sm text-muted-foreground">Nessuna produzione disponibile per questo periodo.</p>
            )}

            {!produzioneCaricamentoVisibile && !produzioneErrore && produzioneMostrata.length > 0 && (
              <div className="-ml-2 h-[300px] w-full">
                <ResponsiveContainer>
                  <LineChart data={produzioneMostrata} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="ts" tickFormatter={formatShortDate} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} minTickGap={20} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      formatter={(value, name) => [`${value} kWh`, name === 'kwh' ? 'Reale' : 'Prevista']}
                      labelFormatter={formatShortDate}
                      contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow-soft)' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="kwh" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} name="kWh reali" />
                    <Line type="monotone" dataKey="kwh_previsti" stroke="var(--chart-2)" strokeWidth={2.5} dot={false} name="kWh previsti" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel eyebrow="Anomalie" title="Segnalazioni impianto" action={datiDemo ? badgeDatiEsempio : null}>
            {anomalieCaricamentoVisibile && (
              <p role="status" className="text-sm text-muted-foreground">Caricamento anomalie…</p>
            )}

            {anomalieErrore && (
              <div className="rounded-xl border border-border p-4">
                <p role="alert" className="text-sm font-semibold text-destructive-foreground">{anomalieErrore}</p>
                <button
                  type="button"
                  onClick={ricaricaDettaglio}
                  className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
                >
                  Riprova
                </button>
              </div>
            )}

            {erroreChiusura && (
              <p role="alert" className="mb-3 rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{erroreChiusura}</p>
            )}

            {!anomalieCaricamentoVisibile && !anomalieErrore && impiantoAnomalie.length === 0 && (
              <p className="text-sm text-muted-foreground">Nessuna anomalia registrata per questo impianto.</p>
            )}

            {!anomalieCaricamentoVisibile && !anomalieErrore && (
              <ul className="space-y-3">
                {impiantoAnomalie.map((item) => {
                  const inChiusura = anomaliaInChiusura === item.id
                  return (
                    <li key={item.id} className={`rounded-xl border border-border p-4 ${item.stato === 'chiusa' ? 'bg-muted/50' : ''}`}>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <p className="font-semibold text-foreground">{item.tipo || 'Tipo non identificato'}</p>
                        <StatusBadge status={item.stato} />
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-gradient-sun" style={{ width: `${Math.min(100, Math.max(0, Number(item.score ?? 0) * 100))}%` }} />
                        </div>
                        <span className="text-xs font-bold text-foreground tabular-nums">Score {Number(item.score ?? 0).toFixed(2)}</span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground tabular-nums">Inizio {formatDateTime(item.inizio)}{item.fine && ` · Chiusura ${formatDateTime(item.fine)}`}</p>
                      {item.stato === 'aperta' && (
                        <button
                          type="button"
                          disabled={inChiusura}
                          onClick={() => handleCloseAnomalia(item)}
                          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {inChiusura ? 'Chiusura…' : 'Chiudi anomalia'}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  )
}
