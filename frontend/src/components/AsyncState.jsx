export function LoadingState({ message = 'Caricamento…', compact = false }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={compact ? 'text-sm text-muted-foreground' : 'rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-soft'}
    >
      {message}
    </p>
  )
}

export function ErrorState({ message, onRetry, compact = false }) {
  return (
    <div className={compact ? '' : 'rounded-2xl border border-border bg-card p-5 shadow-soft'}>
      <p role="alert" className="text-sm font-semibold text-destructive-foreground">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-9 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Riprova
        </button>
      )}
    </div>
  )
}

export function EmptyState({ message, compact = false }) {
  return (
    <p className={compact ? 'text-sm text-muted-foreground' : 'rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground shadow-soft'}>
      {message}
    </p>
  )
}
