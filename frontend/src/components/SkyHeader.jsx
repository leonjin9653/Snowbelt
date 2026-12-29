import skyArt from '../assets/sky-header.svg?raw'
import bankArt from '../assets/snow-bank.svg?raw'
import { Aurora } from './Aurora.jsx'

// The sky, ridges and trees behind the top of the list and the panel (D23), with the
// aurora over the sky at night.
// Placed inline (not as an <img>) so its colours follow the day or night tokens.
// A snowbank along the bottom covers the trees' feet and marks where the sky ends.
// It stretches to any height; the content keeps clear of the lowest part, where the
// night text colour has too little contrast.
// The resort pages leave the aurora out (aurora={false}), so they open fast.
export function SkyHeader({ className = '', aurora = true, children }) {
  return (
    <header className={`sky ${className}`}>
      <div className="sky__art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: skyArt }} />
      {aurora && <Aurora className="sky__aurora" />}
      <div className="sky__bank" aria-hidden="true" dangerouslySetInnerHTML={{ __html: bankArt }} />
      <div className="sky__content">{children}</div>
    </header>
  )
}
