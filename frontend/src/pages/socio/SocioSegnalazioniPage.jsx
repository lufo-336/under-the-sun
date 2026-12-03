import { useEffect, useMemo, useState } from 'react'
import { Send } from 'lucide-react'
import Panel from '../../components/Panel'
import StatusBadge from '../../components/StatusBadge'
import socioService from '../../services/socioService'
import { formatDateTime } from '../../utils/formatters'

const messaggioErrore = (errore) => errore?.message || 'Impossibile completare la richiesta.'

export default function SocioSegnalazioniPage() {
  const [testo, setTesto] = useState('')
  const [items, setItems] = useState([])
  const [caricamento, setCaricamento] = useState(true)
  const [invio, setInvio] = useState(false)
  const [erroreStorico, setErroreStorico] = useState('')
  const [erroreInvio, setErroreInvio] = useState('')
  const [conferma, setConferma] = useState('')
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let attivo = true
    socioService.elencoSegnalazioni()
      .then((risposta) => {
        if (!attivo) return
        setItems((correnti) => {
          const idsCorrenti = new Set(correnti.map((item) => item.id))
          return [...correnti, ...risposta.filter((item) => !idsCorrenti.has(item.id))]
        })
      })
      .catch((requestError) => {
        if (attivo) setErroreStorico(messaggioErrore(requestError))
      })
      .finally(() => {
        if (attivo) setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [tentativo])

  const handleSubmit = async (event) => {
    event.preventDefault()
    const testoPulito = testo.trim()
    if (!testoPulito || invio) return

    setInvio(true)
    setErroreInvio('')
    setConferma('')
    try {
      const segnalazione = await socioService.inviaSegnalazione(testoPulito)
      setItems((correnti) => [segnalazione, ...correnti.filter((item) => item.id !== segnalazione.id)])
      setErroreStorico('')
      setTesto('')
      setConferma(
        segnalazione.categoria == null && segnalazione.urgenza == null
          ? 'Segnalazione registrata. La classificazione arriverà a breve.'
          : 'Segnalazione registrata.'
      )
    } catch (requestError) {
      setErroreInvio(messaggioErrore(requestError))
    } finally {
      setInvio(false)
    }
  }

  const ricaricaStorico = () => {
    setCaricamento(true)
    setErroreStorico('')
    setTentativo((corrente) => corrente + 1)
  }

  const list = useMemo(() => [...items].sort((a, b) => new Date(b.ts) - new Date(a.ts)), [items])

  return (
    <div className="space-y-6">
      <Panel eyebrow="Nuova" title="Invia una comunicazione">
        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="grid gap-2 text-sm font-medium text-foreground">
            Dettaglio segnalazione
            <textarea
              value={testo}
              onChange={(event) => {
                setTesto(event.target.value)
                setErroreInvio('')
                setConferma('')
              }}
              placeholder="Descrivi il problema o la richiesta…"
              rows={4}
              maxLength={2000}
              className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm"
            />
          </label>
          <p className="text-xs text-muted-foreground">Non inserire dati personali come IBAN o codice fiscale.</p>
          {erroreInvio && <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{erroreInvio}</p>}
          {conferma && <p role="status" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-strong">{conferma}</p>}
          <button type="submit" disabled={!testo.trim() || invio} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-primary px-5 font-semibold text-primary-foreground shadow-glow transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            <Send className="h-4 w-4" aria-hidden="true" /> {invio ? 'Invio…' : 'Invia segnalazione'}
          </button>
        </form>
      </Panel>

      <Panel eyebrow="Storico" title="Le tue segnalazioni">
        {caricamento && <p role="status" className="text-sm text-muted-foreground">Caricamento segnalazioni…</p>}
        {erroreStorico && (
          <div className="rounded-xl border border-border p-4">
            <p role="alert" className="text-sm font-semibold text-destructive-foreground">{erroreStorico}</p>
            <button type="button" onClick={ricaricaStorico} className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80">
              Riprova
            </button>
          </div>
        )}
        {!caricamento && !erroreStorico && list.length === 0 && (
          <p className="text-sm text-muted-foreground">Non hai ancora inviato segnalazioni.</p>
        )}
        {!caricamento && !erroreStorico && list.length > 0 && <ul className="divide-y divide-border">
          {list.map((item) => (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm text-foreground">{item.testo}</p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">#{item.id} · {formatDateTime(item.ts)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Segnalazione generale</p>
              </div>
              <div className="flex flex-wrap items-start justify-end gap-2">
                {item.categoria == null && item.urgenza == null && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">
                    In attesa di classificazione
                  </span>
                )}
                <StatusBadge status={item.stato} />
              </div>
            </li>
          ))}
        </ul>}
      </Panel>
    </div>
  )
}
