// What the note beside the location button says for each step of useDistances
const LOCATION_NOTES = {
  locating: 'Finding you…',
  loading: 'Straight-line distances for now. Drive times are on the way…',
  drive: 'Open hills first, then nearest by drive time from you.',
  straight: 'Drive times aren’t available right now, so these are straight-line distances.',
  denied: 'Location is off, so hills are listed open first, then A–Z. You can allow it in your browser settings.',
  unavailable: 'Couldn’t get your location, so hills are listed open first, then A–Z.',
}
const LINGERS = new Set(['denied', 'unavailable']) // problems stay until the next try

// A small round button on the map, under the zoom buttons: sort hills by distance.
// Its note pops up beside it and fades after a few seconds (CSS), unless something
// went wrong. key={status} restarts that fade for each new step.
export function LocateButton({ status, onLocate }) {
  const busy = status === 'locating' || status === 'loading'
  const on = status === 'drive' || status === 'straight'
  return (
    <div className="locate-control">
      <button
        type="button"
        className={`locate-control__button${busy ? ' is-busy' : ''}${on ? ' is-on' : ''}`}
        // aria-disabled, not disabled: a disabled button drops keyboard focus to the page
        onClick={busy ? undefined : onLocate}
        aria-disabled={busy}
        aria-label="Sort hills by distance from me"
        title="Sort hills by distance from me"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {status !== 'idle' && (
        <p key={status} className={`locate-control__note${LINGERS.has(status) ? ' is-lingering' : ''}`} role="status">
          {LOCATION_NOTES[status]}
        </p>
      )}
    </div>
  )
}
