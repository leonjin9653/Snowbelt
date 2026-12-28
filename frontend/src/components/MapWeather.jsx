import L from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Marker, useMap } from 'react-leaflet'
import { glowSize } from '../lib/glow.js'
import { statusOf } from '../lib/format.js'
import { Aurora } from './Aurora.jsx'

const PANE_EVENTS = 'move zoom zoomend viewreset resize'

// A Leaflet pane that stays fixed to the map's frame instead of sliding with the map.
// Leaflet moves one big layer when you drag; this pane is moved back by the same amount,
// so falling snow stays put on screen while still sitting below the name labels.
function useFixedPane(name, zIndex) {
  const map = useMap()
  // Made once, during the first render (useState's starting value runs only then)
  const [pane] = useState(() => {
    const element = map.getPane(name) ?? map.createPane(name)
    element.style.zIndex = zIndex
    element.style.pointerEvents = 'none'
    return element
  })
  useEffect(() => {
    const element = map.getPane(name)
    const place = () => {
      L.DomUtil.setPosition(element, map.containerPointToLayerPoint([0, 0]))
      const size = map.getSize()
      element.style.width = `${size.x}px`
      element.style.height = `${size.y}px`
    }
    place()
    map.on(PANE_EVENTS, place)
    return () => map.off(PANE_EVENTS, place)
  }, [map, name])
  return pane
}

// Gentle snow over the whole map, heavier when the selected resort has snow (mapSnow),
// and the aurora across the top of the map at night. Decoration only: the panel's
// numbers are what tell people it is snowing.
export function MapWeather({ intensity }) {
  const pane = useFixedPane('weather', 450)
  return createPortal(
    <>
      <Aurora className="map-aurora" />
      <div className={`map-snow map-snow--${intensity}`} aria-hidden="true">
        <span className="map-snow__sheet map-snow__sheet--far" />
        <span className="map-snow__sheet map-snow__sheet--middle" />
        <span className="map-snow__sheet map-snow__sheet--near" />
      </div>
    </>,
    pane,
  )
}

// At night, a warm glow behind each open resort's pin: bigger when more runs are open.
// By day the glow's opacity (--glow) is 0.
export function PinGlows({ resorts }) {
  const map = useMap()
  // The glow pane must exist before the markers are added to it, so it's made during the
  // first render (useState's starting value runs once), not in an effect afterwards
  useState(() => {
    if (map.getPane('glow')) return
    const pane = map.createPane('glow')
    pane.style.zIndex = 440 // above the tiles, below the snow and the name labels
    pane.style.pointerEvents = 'none'
  })
  // New icons only when the open resorts or their runs change
  const glows = useMemo(
    () =>
      resorts
        .filter((r) => statusOf(r) === 'open')
        .map((r) => ({
          resort: r,
          icon: L.divIcon({
            className: 'pin-glow-icon',
            iconSize: [0, 0],
            html: `<span class="pin-glow" style="--size:${glowSize(r.latest_report)}px"></span>`,
          }),
        })),
    [resorts],
  )
  return glows.map(({ resort, icon }) => (
    <Marker
      key={`glow-${resort.slug}`}
      position={[resort.latitude, resort.longitude]}
      pane="glow"
      icon={icon}
      interactive={false}
      keyboard={false}
    />
  ))
}
