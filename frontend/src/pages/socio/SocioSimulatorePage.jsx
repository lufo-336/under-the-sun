import { useEffect, useState } from 'react'
import { ArrowRight, Euro, Leaf, Sparkles, Zap } from 'lucide-react'
import Panel from '../../components/Panel'
import socioService from '../../services/socioService'
import { formatCurrency } from '../../utils/formatters'

const formatLocalNumber = (value) => new Intl.NumberFormat('it-IT', {
  useGrouping: 'always',
  maximumFractionDigits: 0
}).format(Number(value ?? 0))

const messaggioErrore = (errore) => {
  if (errore?.status === 403) return 'Non hai i permessi per usare il simulatore.'
  if (errore?.status === 401) return 'Sessione scaduta: accedi di nuovo.'
  return errore?.message || 'Impossibile calcolare la simulazione.'
}

export default function SocioSimulatorePage() {
  const [form, setForm] = useState({
    consumo_annuo_kwh: '',
    quota_spostata_ore_diurne_pct: 20
  })
  const [risultato, setRisultato] = useState(null)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true

    const timer = setTimeout(() => {
      const input = { ...form }
      if (input.consumo_annuo_kwh === '') delete input.consumo_annuo_kwh

      socioService.simulazione(input)
        .then((risposta) => {
          if (attivo) setRisultato(risposta)
        })
        .catch((requestError) => {
          if (attivo) setErrore(messaggioErrore(requestError))
        })
        .finally(() => {
          if (attivo) setCaricamento(false)
        })
    }, 350)

    return () => {
      attivo = false
      clearTimeout(timer)
    }
  }, [form, tentativo])

  const handleChange = (event) => {
    const { name, value } = event.target
    const numericValue = name === 'consumo_annuo_kwh' && value === '' ? '' : Number(value)
    setForm((prev) => ({
      ...prev,
      [name]: numericValue === '' ? '' : Number.isFinite(numericValue) ? numericValue : 0
    }))
    setCaricamento(true)
    setErrore('')
  }

  const ricarica = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  const rows = risultato
    ? [
        {
          icon: Zap,
          label: 'kWh condivisi',
          current: `${formatLocalNumber(risultato.confronto_attuale.kwh_condivisi)} kWh`,
          estimated: `${formatLocalNumber(risultato.kwh_condivisi_stimati)} kWh`
        },
        {
          icon: Euro,
          label: 'Incentivo',
          current: `${formatCurrency(risultato.confronto_attuale.incentivo_eur)}/anno`,
          estimated: `${formatCurrency(risultato.incentivo_eur_stimato)}/anno`
        },
        {
          icon: Leaf,
          label: 'CO2 evitata',
          current: `${formatLocalNumber(risultato.confronto_attuale.co2_evitata_kg)} kg`,
          estimated: `${formatLocalNumber(risultato.co2_evitata_kg_stimata)} kg`
        }
      ]
    : []

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Panel eyebrow="Parametri" title="Il tuo scenario">
        <div className="space-y-7">
          <label className="grid gap-2 text-sm font-medium text-foreground">
            Consumo annuo (kWh)
            <input
              type="number"
              name="consumo_annuo_kwh"
              min={0}
              max={20000}
              value={form.consumo_annuo_kwh}
              onChange={handleChange}
              className="h-11 rounded-xl border border-input bg-background px-3 text-base tabular-nums"
            />
            <span className="text-xs text-muted-foreground">Lascia vuoto per usare il consumo reale associato al tuo profilo.</span>
          </label>
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <label htmlFor="quota-spostata" className="text-sm font-medium text-foreground">Quota spostata nelle ore diurne</label>
              <span className="text-2xl font-extrabold text-primary tabular-nums">{form.quota_spostata_ore_diurne_pct}%</span>
            </div>
            <input
              id="quota-spostata"
              type="range"
              name="quota_spostata_ore_diurne_pct"
              min={0}
              max={100}
              value={form.quota_spostata_ore_diurne_pct}
              onChange={handleChange}
              className="h-2 w-full cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums"><span>0%</span><span>50%</span><span>100%</span></div>
          </div>
        </div>
      </Panel>

      <Panel eyebrow="Confronto" title="Attuale vs stimato">
        {caricamento && !risultato && (
          <p role="status" className="text-sm text-muted-foreground">Calcolo della simulazione…</p>
        )}

        {errore && (
          <div className="rounded-xl border border-border p-4">
            <p role="alert" className="text-sm font-semibold text-destructive-foreground">{errore}</p>
            <button
              type="button"
              onClick={ricarica}
              className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80"
            >
              Riprova
            </button>
          </div>
        )}

        {!errore && risultato && (
          <>
            <div className="mb-5 flex items-center gap-3 rounded-2xl bg-gradient-sun p-4 text-primary-foreground shadow-glow">
              <Sparkles className="h-6 w-6 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide opacity-90">Incentivo annuo stimato</p>
                <p className="text-2xl font-extrabold tabular-nums">{formatCurrency(risultato.incentivo_eur_stimato)}</p>
              </div>
            </div>
            {caricamento && (
              <p role="status" className="mb-3 text-xs text-muted-foreground">Aggiornamento della stima…</p>
            )}
            <div className="space-y-3">
              {rows.map(({ icon: Icon, label, current, estimated }) => (
                <div key={label} className="rounded-2xl border border-border bg-background p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><Icon className="h-4 w-4 text-primary" aria-hidden="true" />{label}</p>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 tabular-nums">
                    <div><p className="text-[11px] uppercase text-muted-foreground">Attuale</p><p className="font-semibold text-muted-foreground">{current}</p></div>
                    <ArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
                    <div><p className="text-[11px] uppercase text-muted-foreground">Stimato</p><p className="text-lg font-extrabold text-foreground">{estimated}</p></div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
