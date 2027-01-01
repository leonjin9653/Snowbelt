// A load failed: say so plainly and offer to try again. It stays on screen, with `trying`
// set, until the next answer comes. `children` (optional) is a way around it, such as a
// link to the resort's own report.
export function ErrorNote({ onRetry, trying = false, children }) {
  return (
    <div className="error-note" role="alert">
      <p>snowbelt’s live conditions aren’t loading. Check your connection, then try again.</p>
      <button type="button" onClick={trying ? undefined : onRetry} aria-disabled={trying}>
        {trying ? 'Trying…' : 'Try again'}
      </button>
      {children && <p className="error-note__fallback">{children}</p>}
    </div>
  )
}
