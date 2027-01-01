// In place of live numbers that are still on their way: pale bars shaped like the rows
// that will replace them
export function LoadingRows({ rows = 4 }) {
  return (
    <div className="loading-rows" role="status">
      <span className="visually-hidden">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="loading-rows__row" aria-hidden="true">
          <span />
          <span />
        </span>
      ))}
    </div>
  )
}
