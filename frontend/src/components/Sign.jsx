import { STATUS_LABELS } from '../lib/format.js'

// The status dot (D23): solid gold for open, solid grey-blue for closed, hollow for
// no report, out of date or unknown. Colour alone never carries it: the word is
// always there, visibly or for screen readers.
export function StatusDot({ status }) {
  return <span className={`status-dot status-dot--${status}`} aria-hidden="true" />
}

// `label` replaces the usual word, e.g. "Last report: Open, Dec 29" for a paused hill
export function StatusSign({ status, label }) {
  return (
    <span className={`status status--${status}`}>
      <StatusDot status={status} />
      {label ?? STATUS_LABELS[status]}
    </span>
  )
}
