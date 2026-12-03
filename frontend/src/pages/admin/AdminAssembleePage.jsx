import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, Sparkles } from 'lucide-react'
import verbaliService from '../../services/verbaliService'
import { formatShortDate } from '../../utils/formatters'

const messaggioErrore = (errore) => errore?.message || 'Impossibile caricare i verbali.'

export default function AdminAssembleePage() {
  const [expandedIds, setExpandedIds] = useState([])
  const [verbali, setVerbali] = useState([])
  const [dettagli, setDettagli] = useState({})
  const [caricamento, setCaricamento] = useState(true)
  const [caricamentiDettagli, setCaricamentiDettagli] = useState({})
  const [errore, setErrore] = useState('')
  const [erroriDettagli, setErroriDettagli] = useState({})
  const [tentativo, setTentativo] = useState(0)
  const richiesteInCorso = useRef(new Set())

  useEffect(() => {
    let attivo = true
    verbaliService.elenco()
      .then((risposta) => {
        if (!attivo) return
        if (!Array.isArray(risposta)) {
          throw new Error('La risposta del server per i verbali non è valida.')
        }
        setVerbali(risposta)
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
  }, [tentativo])

  const caricaDettaglio = (id) => {
    if (richiesteInCorso.current.has(id)) return
    richiesteInCorso.current.add(id)
    setCaricamentiDettagli((correnti) => ({ ...correnti, [id]: true }))
    setErroriDettagli((correnti) => ({ ...correnti, [id]: '' }))

    verbaliService.dettaglio(id)
      .then((risposta) => {
        if (!risposta || typeof risposta !== 'object' || Array.isArray(risposta)) {
          throw new Error('La risposta del server per il verbale non è valida.')
        }
        setDettagli((correnti) => ({ ...correnti, [id]: risposta }))
      })
      .catch((requestError) => {
        setErroriDettagli((correnti) => ({ ...correnti, [id]: messaggioErrore(requestError) }))
      })
      .finally(() => {
        richiesteInCorso.current.delete(id)
        setCaricamentiDettagli((correnti) => ({ ...correnti, [id]: false }))
      })
  }

  const handleToggle = (id) => {
    if (expandedIds.includes(id)) {
      setExpandedIds((correnti) => correnti.filter((item) => item !== id))
      return
    }

    setExpandedIds((correnti) => [...correnti, id])
    if (!dettagli[id]) caricaDettaglio(id)
  }

  const ricaricaElenco = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  return (
    <div className="space-y-5">
      {caricamento && <p role="status" className="text-sm text-muted-foreground">Caricamento verbali…</p>}
      {errore && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p role="alert" className="text-sm font-semibold text-destructive-foreground">{errore}</p>
          <button type="button" onClick={ricaricaElenco} className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80">
            Riprova
          </button>
        </div>
      )}
      {!caricamento && !errore && verbali.length === 0 && (
        <p className="text-sm text-muted-foreground">Nessun verbale disponibile.</p>
      )}
      {verbali.map((verbale) => {
        const isExpanded = expandedIds.includes(verbale.id)
        return (
          <article key={verbale.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
            <h2 className="text-lg font-bold text-foreground">Verbale del {formatShortDate(verbale.data_assemblea)}</h2>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
              <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />Assemblea dei soci</span>
            </div>

            <div className="mt-4 rounded-xl border border-accent/40 bg-accent-soft p-4">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-accent-strong">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Sintesi automatica LLM
              </p>
              <p className="text-sm leading-relaxed text-foreground">{verbale.sintesi || 'Sintesi non disponibile.'}</p>
            </div>

            <button
              type="button"
              onClick={() => handleToggle(verbale.id)}
              aria-expanded={isExpanded}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              {isExpanded ? 'Chiudi verbale' : 'Leggi il verbale completo'}
              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {isExpanded && (
              <div className="mt-3 border-t border-border pt-3">
                {caricamentiDettagli[verbale.id] && (
                  <p role="status" className="text-sm text-muted-foreground">Caricamento del verbale…</p>
                )}
                {erroriDettagli[verbale.id] && (
                  <div>
                    <p role="alert" className="text-sm font-semibold text-destructive-foreground">{erroriDettagli[verbale.id]}</p>
                    <button
                      type="button"
                      onClick={() => caricaDettaglio(verbale.id)}
                      className="mt-2 h-8 rounded-lg bg-secondary px-3 text-xs font-semibold text-secondary-foreground transition hover:bg-secondary/80"
                    >
                      Riprova
                    </button>
                  </div>
                )}
                {dettagli[verbale.id] && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {dettagli[verbale.id].testo || 'Testo del verbale non disponibile.'}
                  </p>
                )}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
