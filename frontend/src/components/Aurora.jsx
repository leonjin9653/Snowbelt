import auroraOne from '../assets/aurora-1.svg?raw'
import auroraTwo from '../assets/aurora-2.svg?raw'

// Two slowly drifting curtains of northern lights (D23). Night only: the layer's
// opacity is the --glow token, 0 by day and 1 at night. Placed inline so it needs no
// extra request; the drift is CSS (effects.css) and stops for reduced motion.
export function Aurora({ className = '' }) {
  return (
    <div
      className={`aurora ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: auroraOne + auroraTwo }}
    />
  )
}
