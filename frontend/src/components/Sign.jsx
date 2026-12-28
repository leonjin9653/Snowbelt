import { STATUS_LABELS } from '../lib/format.js'

// The status dot (D23): solid gold for open, solid grey-blue for closed, hollow for
// no report, out of date or unknown. Colour alone never carries it: the word is
// always there, visibly or for screen readers.
export function StatusDot({ status }) {
  return <span className={`status-dot status-dot--${status}`} aria-hidden="true" />
}

export function StatusSign({ status }) {
  return (
    <span className={`status status--${status}`}>
      <StatusDot status={status} />
      {STATUS_LABELS[status]}
    </span>
  )
}
