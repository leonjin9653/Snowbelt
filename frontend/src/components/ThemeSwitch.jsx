import { useSyncExternalStore } from 'react'
import { onPreferenceChange, readPreference, setPreference } from '../lib/theme.js'

const ICONS = {
  // Half sun, half moon: follows the sky
  auto: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
    </>
  ),
  day: (
    <>
      <circle cx="8" cy="8" r="3.2" fill="currentColor" />
      <path
        d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
  night: <path d="M10.5 1.8a6.3 6.3 0 1 0 3.7 9.4A5.2 5.2 0 0 1 10.5 1.8z" fill="currentColor" />,
}

const CHOICES = [
  ['auto', 'Auto', 'Dark from sunset to sunrise'],
  ['day', 'Light', 'Always light'],
  ['night', 'Dark', 'Always dark'],
]

// Light, dark, or follow the sun (the default). The choice is saved on this device.
// Icons only, to fit beside the logo; the words are there for screen readers and
// show as a tooltip on hover.
export function ThemeSwitch() {
  // 'auto' while a resort page is built (no saved choice there); the browser then
  // reads the visitor's own choice
  const preference = useSyncExternalStore(onPreferenceChange, readPreference, () => 'auto')
  return (
    <div className="theme-switch" role="group" aria-label="Colour theme">
      {CHOICES.map(([value, label, title]) => (
        <button
          key={value}
          type="button"
          className="theme-switch__option"
          aria-pressed={preference === value}
          title={title}
          onClick={() => setPreference(value)}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            {ICONS[value]}
          </svg>
          <span className="visually-hidden">{label}</span>
        </button>
      ))}
    </div>
  )
}
