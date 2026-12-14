import { useEffect, useState } from 'react'
import { Bot, UserCheck } from 'lucide-react'
import Panel from '../../components/Panel'
import StatusBadge from '../../components/StatusBadge'
import UrgencyBadge from '../../components/UrgencyBadge'
import segnalazioniService from '../../services/segnalazioniService'
import { formatDateTime } from '../../utils/formatters'

const stateOptions = [['aperta', 'Aperta'], ['in_corso', 'In corso'], ['chiusa', 'Chiusa']]
const urgencyOptions = [['alta', 'Alta'], ['media', 'Media'], ['bassa', 'Bassa']]
const dimensionePagina = 50
const categoryOptions = [
  ['guasto_impianto', 'Guasto impianto'],
  ['bolletta_pagamenti', 'Bollette e pagamenti'],
  ['incentivi_ripartizione', 'Incentivi e ripartizione'],
  ['adesione_recesso', 'Adesione e recesso'],
  ['informazioni', 'Informazioni'],
  ['reclamo', 'Reclamo']
]

const messaggioErrore = (errore, fallback = 'Impossibile completare la richiesta.') => {
  if (errore?.status === 403) return 'Non hai i permessi per gestire le segnalazioni.'
  if (errore?.status === 401) return 'Sessione scaduta: accedi di nuovo.'
  return errore?.message || fallback
}

function FilterChips({ label, value, onChange, options }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="shrink-0 text-xs font-semibold text-muted-foreground">{label}</span>
      {[['tutte', 'Tutte'], ...options].map(([key, text]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${value === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function ReviewSelect({ label, value, options, onChange, disabled = false }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-muted-foreground">
      {label}
      <select
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-9 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground disabled:opacity-60"
      >
        {!value && <option value="">Non classificata</option>}
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  )
}

export default function OperatoreSegnalazioniPage() {
  const [filters, setFilters] = useState({ stato: 'tutte', urgenza: 'tutte', categoria: 'tutte' })
  const [items, setItems] = useState([])
  const [totale, setTotale] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [tentativo, setTentativo] = useState(0)
  const [aggiornamentoId, setAggiornamentoId] = useState(null)
  const [erroreAzione, setErroreAzione] = useState('')

  useEffect(() => {
    let attivo = true
    const query = { pagina }
    for (const chiave of ['stato', 'urgenza', 'categoria']) {
      if (filters[chiave] !== 'tutte') query[chiave] = filters[chiave]
    }

    segnalazioniService.elenco(query)
      .then((risposta) => {
        if (!attivo) return
        if (!risposta || !Array.isArray(risposta.dati)) {
          throw new Error('La risposta del server per le segnalazioni non è valida.')
        }
        setItems(risposta.dati)
        const nuovoTotale = Number(risposta.totale ?? risposta.dati.length)
        setTotale(nuovoTotale)
        const ultimaPagina = Math.max(1, Math.ceil(nuovoTotale / dimensionePagina))
        if (pagina > ultimaPagina) {
          setPagina(ultimaPagina)
          setCaricamento(true)
        }
      })
      .catch((requestError) => {
        if (attivo) setErrore(messaggioErrore(requestError, 'Impossibile caricare le segnalazioni.'))
      })
      .finally(() => {
        if (attivo) setCaricamento(false)
      })

    return () => {
      attivo = false
    }
  }, [filters, pagina, tentativo])

  const cambiaFiltro = (campo, valore) => {
    if (filters[campo] === valore) return
    setCaricamento(true)
    setErrore('')
    setPagina(1)
    setFilters((prev) => ({ ...prev, [campo]: valore }))
  }

  const cambiaPagina = (nuovaPagina) => {
    setCaricamento(true)
    setErrore('')
    setPagina(nuovaPagina)
  }

  const ricarica = () => {
    setCaricamento(true)
    setErrore('')
    setTentativo((corrente) => corrente + 1)
  }

  const aggiornaSegnalazione = async (id, campi) => {
    setAggiornamentoId(id)
    setErroreAzione('')
    try {
      const aggiornata = await segnalazioniService.aggiorna(id, campi)
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...aggiornata } : item)))
      setTentativo((corrente) => corrente + 1)
    } catch (requestError) {
      setErroreAzione(messaggioErrore(requestError, 'Impossibile aggiornare la segnalazione.'))
    } finally {
      setAggiornamentoId(null)
    }
  }

  return (
    <div className="space-y-6">
      <Panel className="space-y-3">
        <FilterChips label="Stato" value={filters.stato} onChange={(stato) => cambiaFiltro('stato', stato)} options={stateOptions} />
        <FilterChips label="Urgenza" value={filters.urgenza} onChange={(urgenza) => cambiaFiltro('urgenza', urgenza)} options={urgencyOptions} />
        <FilterChips label="Categoria" value={filters.categoria} onChange={(categoria) => cambiaFiltro('categoria', categoria)} options={categoryOptions} />
      </Panel>

      {erroreAzione && (
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm font-semibold text-destructive-foreground">{erroreAzione}</p>
      )}

      {caricamento && (
        <p role="status" className="text-sm text-muted-foreground">Caricamento segnalazioni…</p>
      )}

      {errore && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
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

      {!caricamento && !errore && (
        <p className="text-xs text-muted-foreground tabular-nums">{totale} segnalazioni</p>
      )}

      {!caricamento && !errore && totale > dimensionePagina && (
        <nav aria-label="Paginazione segnalazioni" className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={pagina === 1}
            onClick={() => cambiaPagina(pagina - 1)}
            className="h-9 rounded-lg border border-border px-3 text-sm font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Precedente
          </button>
          <span className="text-sm tabular-nums text-muted-foreground">
            Pagina {pagina} di {Math.ceil(totale / dimensionePagina)}
          </span>
          <button
            type="button"
            disabled={pagina >= Math.ceil(totale / dimensionePagina)}
            onClick={() => cambiaPagina(pagina + 1)}
            className="h-9 rounded-lg border border-border px-3 text-sm font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Successiva
          </button>
        </nav>
      )}

      <div className="space-y-4">
        {!caricamento && !errore && items.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nessuna segnalazione con questi filtri.</p>}
        {!errore && items.map((item) => {
          const inAggiornamento = aggiornamentoId === item.id
          return (
            <article key={item.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <header className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-foreground tabular-nums">#{item.id}</span>
                <span className="text-xs text-muted-foreground">{item.canale} · {formatDateTime(item.ts)}</span>
                <span className="ml-auto flex gap-2"><StatusBadge status={item.stato} /><UrgencyBadge urgency={item.urgenza ?? item.urgenza_llm} /></span>
              </header>
              <p className="mt-3 text-sm leading-relaxed text-foreground">{item.testo}</p>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <section className="rounded-xl border border-dashed border-border bg-muted/40 p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    <Bot className="h-4 w-4" aria-hidden="true" /> Classificazione AI (LLM)
                  </h3>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-xs text-muted-foreground">categoria_llm</dt><dd className="mt-0.5 font-semibold text-foreground">{item.categoria_llm ?? 'Non classificata'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">urgenza_llm</dt><dd className="mt-0.5"><UrgencyBadge urgency={item.urgenza_llm} /></dd></div>
                  </dl>
                </section>

                <section className="rounded-xl border border-primary/30 bg-secondary p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-secondary-foreground">
                    <UserCheck className="h-4 w-4" aria-hidden="true" /> Revisione operatore
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <ReviewSelect label="Categoria" value={item.categoria} options={categoryOptions} disabled={inAggiornamento} onChange={(value) => aggiornaSegnalazione(item.id, { categoria: value })} />
                    <ReviewSelect label="Urgenza" value={item.urgenza} options={urgencyOptions} disabled={inAggiornamento} onChange={(value) => aggiornaSegnalazione(item.id, { urgenza: value })} />
                    <ReviewSelect label="Stato" value={item.stato} options={stateOptions} disabled={inAggiornamento} onChange={(value) => aggiornaSegnalazione(item.id, { stato: value })} />
                  </div>
                  {inAggiornamento && (
                    <p role="status" className="mt-2 text-xs text-muted-foreground">Salvataggio…</p>
                  )}
                  {item.stato !== 'chiusa' && (
                    <button
                      type="button"
                      disabled={inAggiornamento}
                      onClick={() => aggiornaSegnalazione(item.id, { stato: 'chiusa' })}
                      className="mt-3 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {inAggiornamento ? 'Chiusura…' : 'Segna come chiusa'}
                    </button>
                  )}
                </section>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
