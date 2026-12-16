import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Euro, PlugZap } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import KpiCard from '../../components/KpiCard'
import Panel from '../../components/Panel'
import socioService from '../../services/socioService'
import { formatCurrency, formatNumber } from '../../utils/formatters'

const ANNO_DEMO = 2026

// '2026-01' → 'gennaio 2026' (breve: 'gen'). I mesi del contratto sono in UTC.
const nomeMese = (mese, breve = false) => {
  const [anno, numero] = mese.split('-').map(Number)
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'UTC',
    month: breve ? 'short' : 'long',
    ...(breve ? {} : { year: 'numeric' })
  }).format(new Date(Date.UTC(anno, numero - 1, 1)))
}

const messaggioErrore = (errore) => {
  if (errore?.status === 403) return 'Non hai i permessi per vedere queste bollette.'
  return errore?.message || 'Impossibile caricare le bollette.'
}

// Storico bollette del socio (US-16): GET /api/me/bollette?anno=
export default function SocioBollettePage() {
  const [anno, setAnno] = useState(ANNO_DEMO)
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true

    socioService.bollette(anno)
      .then((risposta) => {
        if (attivo) setDati(risposta)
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

  const cambiaAnno = (valore) => {
    setCaricamento(true)
    setErrore('')
    setAnno(valore)
  }

  // Il selettore mostra gli anni con bollette, dal più recente; l'anno scelto c'è sempre.
  const anni = [...new Set([...(dati?.anni_disponibili ?? []), anno])].sort((a, b) => b - a)
  const bollette = dati?.bollette ?? []
  const graficoData = bollette.map((b) => ({ ...b, etichetta: nomeMese(b.mese, true) }))
  const mesi = bollette.length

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
            {anni.map((valore) => <option key={valore} value={valore}>{valore}</option>)}
          </select>
        </label>
      </div>

      {errore && <ErrorState message={errore} onRetry={ricarica} />}

      {caricamento && <LoadingState message="Caricamento bollette…" />}

      {!caricamento && !errore && dati && mesi === 0 && (
        <EmptyState message={`Nessuna bolletta per il ${dati.anno}.`} />
      )}

      {!caricamento && !errore && dati && mesi > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <KpiCard
              label="Spesa dell'anno (€)"
              value={dati.importo_eur}
              helper={`${mesi} ${mesi === 1 ? 'bolletta' : 'bollette'} nel ${dati.anno}`}
              tone="sun"
              icon={Euro}
              format="eur"
            />
            <KpiCard
              label="kWh in bolletta"
              value={dati.kwh}
              helper="Energia fatturata dal fornitore"
              tone="slate"
              icon={PlugZap}
            />
          </div>

          <Panel eyebrow={`Bollette ${dati.anno}`} title="Importo mese per mese">
            <div className="-ml-2 h-[280px] w-full">
              <ResponsiveContainer>
                <BarChart data={graficoData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="etichetta" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Importo']}
                    labelFormatter={(_, payload) => (payload?.[0] ? nomeMese(payload[0].payload.mese) : '')}
                    contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow-soft)' }}
                  />
                  <Bar dataKey="importo_eur" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel eyebrow="Storico" title="Elenco delle bollette">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Bollette del {dati.anno}, dalla più recente</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="py-2 pr-4 font-semibold">Mese</th>
                    <th scope="col" className="py-2 pr-4 text-right font-semibold">kWh</th>
                    <th scope="col" className="py-2 text-right font-semibold">Importo</th>
                  </tr>
                </thead>
                <tbody>
                  {[...bollette].reverse().map((b) => (
                    <tr key={b.mese} className="border-b border-border/60 last:border-0">
                      <th scope="row" className="py-2.5 pr-4 text-left font-medium capitalize text-foreground">{nomeMese(b.mese)}</th>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">{formatNumber(b.kwh, 1)}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums text-foreground">{formatCurrency(b.importo_eur)}</td>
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
