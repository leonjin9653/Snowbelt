import L from 'leaflet'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Marker, useMap } from 'react-leaflet'
import { glowSize } from '../lib/glow.js'
import { statusOf } from '../lib/format.js'
import { snowingNow } from '../lib/mapSnow.js'
import { useMediaQuery } from '../lib/useMediaQuery.js'
import { Aurora } from './Aurora.jsx'
import { SnowCanvas } from './SnowCanvas.jsx'

// Flakes over the whole map, and around each resort where it's snowing now
const MAP_FLAKES = { light: 60, moderate: 130, heavy: 230 }
const PATCH_FLAKES = { light: 40, moderate: 75, heavy: 120 }
const PHONE_SHARE = 0.6 // fewer flakes on small screens
// PATCH_FLAKES fill a patch this many px across its radius; smaller patches get fewer
const PATCH_FULL_PX = 90
const KM_PER_DEGREE_LAT = 111.32
const SNOW_REACH_KM = 20 // the radius of the snow around a resort (Leon, Dec 28)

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
// extra snow in a soft patch around each resort where it's snowing now, and the aurora
// across the top of the map at night. Decoration only: the panel's numbers are what
// tell people it is snowing.
export function MapWeather({ intensity, resorts }) {
  const map = useMap()
  const pane = useFixedPane('weather', 450)
  const phone = useMediaQuery('(max-width: 760px)')
  const share = phone ? PHONE_SHARE : 1
  const snowing = useMemo(() => snowingNow(resorts), [resorts])
  // Where each patch sits on screen right now (the map may have moved)
  // The radius is a distance on the ground, so a patch grows and shrinks with the zoom
  // like the map does; its flakes thin out with its area so a small patch isn't crammed
  const getPatches = useCallback(
    () =>
      snowing.map(({ resort, intensity: patch }) => {
        const at = map.latLngToContainerPoint([resort.latitude, resort.longitude])
        const edge = map.latLngToContainerPoint([resort.latitude + SNOW_REACH_KM / KM_PER_DEGREE_LAT, resort.longitude])
        const radius = Math.max(4, at.y - edge.y)
        const area = Math.min(1, (radius / PATCH_FULL_PX) ** 2)
        return {
          key: resort.slug,
          x: at.x,
          y: at.y,
          radius,
          count: Math.max(3, Math.round(PATCH_FLAKES[patch] * share * area)),
        }
      }),
    [snowing, map, share],
  )
  return createPortal(
    <>
      <Aurora className="map-aurora" />
      <SnowCanvas count={Math.round(MAP_FLAKES[intensity] * share)} getPatches={getPatches} />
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
