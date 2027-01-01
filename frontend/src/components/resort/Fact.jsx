// One row of a facts list. Missing values say "Not reported", never 0. `old` mutes a value
// from an out-of-date report.
export function Fact({ label, value, old = false }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd className={value == null ? 'is-missing' : old ? 'is-old' : undefined}>{value ?? 'Not reported'}</dd>
    </div>
  )
}
