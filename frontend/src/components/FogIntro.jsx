import { useEffect, useRef } from 'react'
import { paintFog } from '../lib/fogNoise.js'
import { playSwirl } from '../lib/fogSwirl.js'

// Three banks of cloud, painted once from noise while the loading screen is up.
// density(u, v): where each bank is thick, from its own side of the screen.
const BANKS = [
  { name: 'left', seed: 11, scale: 2.4, cover: 0.66, density: (u) => 1.05 - 0.5 * u },
  { name: 'right', seed: 23, scale: 2.1, cover: 0.64, density: (u) => 0.55 + 0.5 * u },
  { name: 'wisps', seed: 37, scale: 3.6, cover: 0.38, density: (u, v) => 0.7 + 0.3 * Math.sin(v * 3) },
]
const TEXTURE = [240, 150] // small on purpose: CSS stretches it, which keeps it soft

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

// The first visit: the loading screen stays until the data arrives. Then cloud rolls in
// from both sides with snow swirling in it, covers it, and lifts off the map. Nothing waits
// for the fog: it lets clicks through and only starts once the data is ready.
export function FogIntro({ lifting, length, onDone, children }) {
  const banks = useRef([])
  const squall = useRef(null)

  // Paint the clouds straight away, while people are still looking at the loading screen
  useEffect(() => {
    const colour = token('--fog')
    const light = token('--fog-light')
    banks.current.forEach((canvas, i) => {
      if (!canvas) return
      const bank = BANKS[i]
      paintFog(canvas, {
        ...bank,
        colour: bank.name === 'wisps' ? light : colour,
        light,
      })
    })
  }, [])

  useEffect(() => {
    if (!lifting) return
    const seconds = parseFloat(length)
    const stopSquall = playSwirl(squall.current, window.innerWidth, window.innerHeight, {
      delay: seconds * 0.08,
      length: seconds * 0.95,
      shade: token('--flake-edge'),
    })
    const timer = setTimeout(onDone, seconds * 1000 + 100)
    return () => {
      clearTimeout(timer)
      stopSquall()
    }
  }, [lifting, length, onDone])

  return (
    <div
      className={`fog-intro${lifting ? ' fog-intro--lifting' : ''}`}
      style={{ '--fog-length': length }}
    >
      {children}
      <div className="fog-intro__veil" aria-hidden="true" />
      <div className="fog-intro__clouds" aria-hidden="true">
        {BANKS.map((bank, i) => (
          <canvas
            key={bank.name}
            ref={(el) => (banks.current[i] = el)}
            className={`fog-bank fog-bank--${bank.name}`}
            width={TEXTURE[0]}
            height={TEXTURE[1]}
          />
        ))}
        <canvas ref={squall} className="fog-intro__squall" />
      </div>
    </div>
  )
}
