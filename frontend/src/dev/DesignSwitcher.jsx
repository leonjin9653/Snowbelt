import { DESIGN_OPTIONS, setDesignOption, useDesignOption } from './designOptions.js'

function Choice({ name }) {
  const current = useDesignOption(name)
  const { label, options } = DESIGN_OPTIONS[name]
  return (
    <fieldset className="design-switcher__group">
      <legend>{label}</legend>
      {options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={current === value}
          onClick={() => setDesignOption(name, value)}
        >
          {text}
        </button>
      ))}
    </fieldset>
  )
}

// A small panel in the corner for comparing open design choices. Dev only:
// App renders it behind import.meta.env.DEV, so production builds leave it out.
export function DesignSwitcher() {
  const names = Object.keys(DESIGN_OPTIONS)
  if (names.length === 0) return null
  return (
    <aside className="design-switcher" aria-label="Design options (dev only)">
      {names.map((name) => (
        <Choice key={name} name={name} />
      ))}
    </aside>
  )
}
