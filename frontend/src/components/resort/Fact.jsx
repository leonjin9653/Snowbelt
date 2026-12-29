// One row of a facts list. Missing values say "Not reported", never 0.
export function Fact({ label, value }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd className={value == null ? 'is-missing' : undefined}>{value ?? 'Not reported'}</dd>
    </div>
  )
}
