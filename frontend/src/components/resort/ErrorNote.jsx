// A load failed: say so plainly and offer to try again. `children` (optional) is a
// way around it, such as a link to the resort's own report.
export function ErrorNote({ onRetry, children }) {
  return (
    <div className="error-note" role="alert">
      <p>snowbelt’s live conditions aren’t loading. Check your connection, then try again.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
      {children && <p className="error-note__fallback">{children}</p>}
    </div>
  )
}
