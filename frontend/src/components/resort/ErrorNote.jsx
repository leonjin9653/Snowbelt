// A load failed: say so plainly and offer to try again
export function ErrorNote({ onRetry }) {
  return (
    <div className="error-note" role="alert">
      <p>Can’t load this resort right now. Check your connection, then try again.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
