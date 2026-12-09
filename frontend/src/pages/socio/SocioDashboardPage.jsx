import { useEffect, useState } from 'react'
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
import { Euro, Leaf, PlugZap, Zap } from 'lucide-react'
import KpiCard from '../../components/KpiCard'
import Panel from '../../components/Panel'
import socioService from '../../services/socioService'
import { formatShortDate } from '../../utils/formatters'

const granularities = ['ora', 'giorno', 'mese']
const giornoMs = 24 * 60 * 60 * 1000

const dataUtc = (timestamp) => new Date(timestamp).toISOString().slice(0, 10)

// Con «giorno» e «mese» l'anno intero. Con «ora» il backend accetta al massimo 31 giorni:
// si mostrano gli ultimi 7 giorni dell'anno che hanno consumi reali. Non gli ultimi 7 fino
// a oggi, perché i dati possono finire prima (il dataset arriva al 31 ott 2026).
async function caricaConsumi(anno, granularita) {
  const anniInteri = { da: `${anno}-01-01`, a: `${anno + 1}-01-01` }
  if (granularita !== 'ora') {
    return { serie: await socioService.consumi({ ...anniInteri, granularita }), periodo: null }
  }

  const giorni = await socioService.consumi({ ...anniInteri, granularita: 'giorno' })
  const conDati = giorni.filter((giorno) => giorno.kwh != null)
  if (conDati.length === 0) return { serie: [], periodo: null }

  const ultimoGiorno = Date.parse(conDati[conDati.length - 1].ts)
  const primoGiorno = Math.max(Date.UTC(anno, 0, 1), ultimoGiorno - 6 * giornoMs)
  const serie = await socioService.consumi({
    da: dataUtc(primoGiorno),
    a: dataUtc(ultimoGiorno + giornoMs),
    granularita
  })
  return { serie, periodo: { da: primoGiorno, a: ultimoGiorno } }
}

const messaggioErrore = (errore) => {
  if (errore?.status === 403) return 'Non hai i permessi per vedere questi dati.'
  return errore?.message || 'Impossibile caricare i dati della dashboard.'
}

export default function SocioDashboardPage() {
  const [selectedYear, setSelectedYear] = useState(2026)
  const [granularity, setGranularity] = useState('giorno')
  const [riepilogo, setRiepilogo] = useState(null)
  const [consumi, setConsumi] = useState([])
  const [periodoOra, setPeriodoOra] = useState(null)
  const [caricamentoRiepilogo, setCaricamentoRiepilogo] = useState(true)
  const [caricamentoConsumi, setCaricamentoConsumi] = useState(true)
  const [erroreRiepilogo, setErroreRiepilogo] = useState('')
  const [erroreConsumi, setErroreConsumi] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true

    socioService.riepilogo(selectedYear)
      .then((risposta) => {
        if (!attivo) return
        setRiepilogo(risposta)
      })
      .catch((requestError) => {
        if (!attivo) return
        setErroreRiepilogo(messaggioErrore(requestError))
      })
      .finally(() => {
        if (attivo) setCaricamentoRiepilogo(false)
      })

    return () => {
      attivo = false
    }
  }, [selectedYear, tentativo])

  useEffect(() => {
    let attivo = true

    caricaConsumi(selectedYear, granularity)
      .then(({ serie, periodo }) => {
        if (!attivo) return
        setConsumi(serie)
        setPeriodoOra(periodo)
      })
      .catch((requestError) => {
        if (!attivo) return
        setErroreConsumi(messaggioErrore(requestError))
      })
      .finally(() => {
        if (attivo) setCaricamentoConsumi(false)
      })

    return () => {
      attivo = false
    }
  }, [selectedYear, granularity, tentativo])

  const ricarica = () => {
    setCaricamentoRiepilogo(true)
    setCaricamentoConsumi(true)
    setErroreRiepilogo('')
    setErroreConsumi('')
    setTentativo((corrente) => corrente + 1)
  }

  const cambiaAnno = (anno) => {
    setCaricamentoRiepilogo(true)
    setCaricamentoConsumi(true)
    setErroreRiepilogo('')
    setErroreConsumi('')
    setSelectedYear(anno)
  }

  const cambiaGranularita = (valore) => {
    if (valore === granularity) return
    setCaricamentoConsumi(true)
    setErroreConsumi('')
    setGranularity(valore)
  }

  const chartData = consumi

  const kpis = riepilogo
    ? [
        { label: 'kWh condivisi', value: riepilogo.kwh_condivisi, helper: 'Quota CER attiva', tone: 'green', icon: Zap },
        { label: 'Incentivo maturato (€)', value: riepilogo.incentivo_eur, helper: `Anno ${riepilogo.anno ?? selectedYear}`, tone: 'sun', icon: Euro, format: 'eur' },
        { label: 'CO2 evitata (kg)', value: riepilogo.co2_evitata_kg, helper: 'Riduzione stimata', tone: 'green', icon: Leaf },
        { label: 'Totale kWh consumati', value: riepilogo.kwh_consumati, helper: "Consumi dell'anno", tone: 'slate', icon: PlugZap }
      ]
    : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="grid min-w-32 gap-1.5 text-xs font-semibold text-muted-foreground">
          Anno
          <select
            value={selectedYear}
            onChange={(event) => cambiaAnno(Number(event.target.value))}
            disabled={caricamentoRiepilogo}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground disabled:opacity-60"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
        </label>
      </div>

      {erroreRiepilogo && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
          <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{erroreRiepilogo}</p>
          <button
            type="button"
            onClick={ricarica}
            className="mt-4 h-10 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
          >
            Riprova
          </button>
        </div>
      )}

      {caricamentoRiepilogo && (
        <div role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-soft">
          Caricamento dati…
        </div>
      )}

      {!caricamentoRiepilogo && !erroreRiepilogo && riepilogo && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((item) => <KpiCard key={item.label} {...item} />)}
          </div>

          <Panel
            eyebrow={`Andamento consumo ${selectedYear}`}
            title="Consumo reale vs previsto"
            action={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="flex rounded-full bg-muted p-1">
                  {granularities.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => cambiaGranularita(value)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${granularity === value ? 'bg-card text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {caricamentoConsumi && (
              <p role="status" className="text-sm text-muted-foreground">Aggiornamento dei consumi…</p>
            )}

            {!caricamentoConsumi && !erroreConsumi && granularity === 'ora' && periodoOra && (
              <p className="mb-2 text-xs text-muted-foreground">
                Ultimi 7 giorni con dati: dal {formatShortDate(new Date(periodoOra.da).toISOString())} al {formatShortDate(new Date(periodoOra.a).toISOString())}
              </p>
            )}

            {erroreConsumi && (
              <div className="mb-4 rounded-xl border border-border p-4">
                <p role="alert" className="text-sm font-semibold text-destructive-foreground">{erroreConsumi}</p>
                <button
                  type="button"
                  onClick={ricarica}
                  className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
                >
                  Riprova
                </button>
              </div>
            )}

            {!caricamentoConsumi && !erroreConsumi && chartData.length === 0 && (
              <p className="text-sm text-muted-foreground">Nessun consumo disponibile per questo periodo.</p>
            )}

            {!caricamentoConsumi && !erroreConsumi && chartData.length > 0 && (
              <div className="-ml-2 h-[320px] w-full">
                <ResponsiveContainer>
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="ts" tickFormatter={formatShortDate} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} minTickGap={20} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      formatter={(value, name) => [`${value} kWh`, name === 'kwh' ? 'Reale' : 'Previsto']}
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
        </>
      )}
    </div>
  )
}
