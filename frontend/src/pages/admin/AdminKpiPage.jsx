import { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { BatteryCharging, Euro, Factory, Leaf, TriangleAlert, Users, Zap, Sun } from 'lucide-react'
import KpiCard from '../../components/KpiCard'
import Panel from '../../components/Panel'
import comunitaService from '../../services/comunitaService'
import { formatNumber, formatShortDate } from '../../utils/formatters'

const serie = [
  { key: 'kwh_immessi', label: 'kWh immessi', color: 'var(--chart-2)' },
  { key: 'kwh_prelevati', label: 'kWh prelevati', color: 'var(--chart-3)' },
  { key: 'kwh_condivisi', label: 'kWh condivisi', color: 'var(--chart-1)' }
]

const costruisciMetriche = (kpi) => [
  { label: 'Soci', value: kpi.soci, helper: 'Totale iscritti', tone: 'slate', icon: Users },
  { label: 'Impianti', value: kpi.impianti, helper: 'Strutture attive', tone: 'slate', icon: Factory },
  { label: 'kWp totali', value: kpi.kwp_totali, helper: 'Potenza installata', tone: 'sun', icon: Sun },
  { label: 'kWh prodotti', value: kpi.kwh_prodotti, helper: 'Produzione annuale', tone: 'green', icon: BatteryCharging },
  { label: 'kWh condivisi', value: kpi.kwh_condivisi, helper: 'Quota condivisa', tone: 'green', icon: Zap },
  { label: 'Incentivo €', value: kpi.incentivo_eur, helper: 'Bonus erogati', tone: 'sun', icon: Euro, format: 'eur' },
  { label: 'CO2 evitata (kg)', value: kpi.co2_evitata_kg, helper: 'Riduzione ambientale', tone: 'green', icon: Leaf },
  { label: 'Anomalie aperte', value: kpi.anomalie_aperte, helper: 'Monitoraggio tecnico', tone: 'sun', icon: TriangleAlert },
  { label: 'Segnalazioni aperte', value: kpi.segnalazioni_aperte, helper: 'Supporto ai soci', tone: 'slate', icon: TriangleAlert }
]

const messaggioErrore = (errore) => {
  if (errore?.status === 403) return 'Non hai i permessi per vedere i KPI della comunità.'
  if (errore?.status === 401) return 'Sessione scaduta: accedi di nuovo.'
  return errore?.message || 'Impossibile caricare i KPI della comunità.'
}

export default function AdminKpiPage() {
  const [anno, setAnno] = useState(2026)
  const [kpi, setKpi] = useState(null)
  const [energia, setEnergia] = useState([])
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true

    Promise.all([
      comunitaService.kpi(anno),
      comunitaService.energia({ da: `${anno}-01-01`, a: `${anno + 1}-01-01`, granularita: 'mese' })
    ])
      .then(([rispostaKpi, rispostaEnergia]) => {
        if (!attivo) return
        if (!rispostaKpi || typeof rispostaKpi !== 'object' || !Array.isArray(rispostaEnergia)) {
          throw new Error('La risposta del server per i KPI non è valida.')
        }
        setKpi(rispostaKpi)
        setEnergia(rispostaEnergia)
      })
      .catch((requestError) => {
        if (attivo) setErrore(messaggioErrore(requestError))
      })
      .finally(() => {
        if (attivo) setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [anno, tentativo])

  const ricarica = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  const cambiaAnno = (nuovoAnno) => {
    if (nuovoAnno === anno) return
    setCaricamento(true)
    setErrore('')
    setKpi(null)
    setEnergia([])
    setAnno(nuovoAnno)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="grid min-w-32 gap-1.5 text-xs font-semibold text-muted-foreground">
          Anno
          <select
            value={anno}
            onChange={(event) => cambiaAnno(Number(event.target.value))}
            disabled={caricamento}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground disabled:opacity-60"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
        </label>
      </div>

      {caricamento && !kpi && (
        <p role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-soft">
          Caricamento KPI…
        </p>
      )}

      {errore && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
          <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{errore}</p>
          <button
            type="button"
            onClick={ricarica}
            className="mt-4 h-10 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
          >
            Riprova
          </button>
        </div>
      )}

      {!errore && kpi && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {costruisciMetriche(kpi).map((item) => <KpiCard key={item.label} {...item} />)}
          </div>

          <Panel eyebrow={`Energia comunità · ${kpi.anno ?? anno}`} title="Andamento dei flussi energetici">
            {energia.length === 0 && (
              <p className="text-sm text-muted-foreground">Nessun dato energetico disponibile per questo periodo.</p>
            )}
            {energia.length > 0 && (
              <div className="-ml-2 h-[320px] w-full">
                <ResponsiveContainer>
                  <AreaChart data={energia} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      {serie.map((item) => (
                        <linearGradient key={item.key} id={`gradient-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={item.color} stopOpacity={0.28} />
                          <stop offset="100%" stopColor={item.color} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="ts" tickFormatter={formatShortDate} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} minTickGap={20} />
                    <YAxis tickFormatter={(value) => formatNumber(value, 0)} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={56} />
                    <Tooltip
                      formatter={(value, name) => [`${formatNumber(value, 0)} kWh`, name]}
                      labelFormatter={formatShortDate}
                      contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow-soft)' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {serie.map((item) => (
                      <Area key={item.key} type="monotone" dataKey={item.key} name={item.label} stroke={item.color} strokeWidth={2.5} fill={`url(#gradient-${item.key})`} dot={false} />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
