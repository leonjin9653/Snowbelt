import L from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { AttributionControl, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { statusOf } from '../lib/format.js'
import { estimateNoteWidth, estimateSignWidth, placeLabels } from '../lib/mapLabels.js'
import { useReducedMotion } from '../lib/useReducedMotion.js'
import { useTheme } from '../lib/useTheme.js'
import { useDesignOption } from '../dev/designOptions.js'
import { mapSnow } from '../lib/mapSnow.js'
import { MapTintFilter } from './MapTint.jsx'
import { MapWeather, PinGlows } from './MapWeather.jsx'
import { RouteLayer } from './RouteLayer.jsx'

// CARTO's Positron tiles (light_all), recoloured to our day or night palette by
// MapTint.jsx (D23). Since Sept 2026 they need a free key
// (carto.com/basemaps/apikey). The key is public by design (every tile URL carries it);
// restrict it to our domain in CARTO's dashboard. Without a key the tiles show an
// "API KEY REQUIRED" watermark.
const CARTO_KEY = import.meta.env.VITE_CARTO_KEY ?? ''
const TILES = `https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key=${encodeURIComponent(CARTO_KEY)}`
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, ' +
  '&copy; <a href="https://carto.com/attribution/">CARTO</a>, ' +
  'weather <a href="https://open-meteo.com/">Open-Meteo</a>'

if (!CARTO_KEY) console.warn('VITE_CARTO_KEY is not set, so map tiles will be watermarked.')

function escapeHtml(text) {
  const span = document.createElement('span')
  span.textContent = text
  return span.innerHTML
}

// A status dot at the resort and the name as a pill label on the chosen side (D23).
// iconSize [0, 0] puts the element exactly on the point; CSS positions the parts.
// order: its place in the list, so the pins can drop in one after another on first load
function signIcon(resort, side, selected, order) {
  const status = statusOf(resort)
  const classes = ['map-marker', `map-marker--${status}`, `map-marker--${side}`]
  if (selected) classes.push('is-selected')
  return L.divIcon({
    className: 'map-marker-icon',
    iconSize: [0, 0],
    html:
      `<span class="${classes.join(' ')}" style="--drop: ${order}">` +
      '<span class="map-marker__dot"></span>' +
      `<span class="map-marker__sign">${escapeHtml(resort.name)}</span>` +
      '</span>',
  })
}

const ABOUT_HERE = 'You’re about here'
const ABOUT_HERE_KEY = '(about-here)' // can't clash with a resort slug

// Where every label goes (lib/mapLabels.js), re-run when the zoom, the selection or the
// visitor's location changes. Placed first: the selected resort, then "You're about
// here", then open resorts, then the rest. A label with no free spot is hidden.
function useLabelSides(resorts, selectedSlug, origin) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })

  return useMemo(() => {
    const items = resorts.map((r) => {
      const point = map.project([r.latitude, r.longitude], zoom)
      const selected = r.slug === selectedSlug
      return {
        slug: r.slug,
        x: point.x,
        y: point.y,
        width: estimateSignWidth(r.name),
        priority: selected ? 0 : statusOf(r) === 'open' ? 2 : 3,
        mustShow: selected,
      }
    })
    if (origin) {
      const point = map.project([origin.lat, origin.lng], zoom)
      items.push({
        slug: ABOUT_HERE_KEY,
        x: point.x,
        y: point.y,
        width: estimateNoteWidth(ABOUT_HERE),
        priority: 1,
        mustShow: true,
        dot: false,
      })
    }
    return placeLabels(items)
  }, [resorts, selectedSlug, origin, map, zoom])
}

// The "You're about here" label, placed like the resort labels so they never overlap
function AboutHere({ origin, side }) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'map-marker-icon',
        iconSize: [0, 0],
        html:
          `<span class="map-marker map-marker--note map-marker--${side}">` +
          `<span class="map-marker__sign about-here">${ABOUT_HERE}</span></span>`,
      }),
    [side],
  )
  return (
    <Marker position={[origin.lat, origin.lng]} icon={icon} interactive={false} keyboard={false} />
  )
}

// When a resort is picked from the list, slide the map to it if it's off screen.
// Depends on the coordinates, not the resort object: a data refresh makes new objects
// for the same resort, and that shouldn't pan the map back after the user moved it.
// On phones the sheet covers the bottom half, so the pin is kept in the top part.
function FollowSelection({ latitude, longitude, phone }) {
  const map = useMap()
  const reduced = useReducedMotion()
  useEffect(() => {
    if (latitude == null || longitude == null) return
    const point = L.latLng(latitude, longitude)
    if (phone) {
      const size = map.getSize()
      const visible = size.y * PHONE_MAP_SHOWS
      const at = map.latLngToContainerPoint(point)
      const margin = 48
      const inView =
        at.x > margin && at.x < size.x - margin && at.y > margin && at.y < visible - margin
      if (!inView) map.panBy([at.x - size.x / 2, at.y - visible / 2], { animate: !reduced })
    } else if (!map.getBounds().pad(-0.15).contains(point)) {
      map.panTo(point, { animate: !reduced })
    }
  }, [latitude, longitude, map, reduced, phone])
  return null
}

function Labels({ resorts, selectedSlug, onSelect, origin }) {
  const sides = useLabelSides(resorts, selectedSlug, origin)
  return (
    <>
      <Signs resorts={resorts} selectedSlug={selectedSlug} onSelect={onSelect} sides={sides} />
      {origin && <AboutHere origin={origin} side={sides[ABOUT_HERE_KEY] ?? 'above'} />}
    </>
  )
}

function Signs({ resorts, selectedSlug, onSelect, sides }) {
  // Build icons only when something they show changes; a new icon replaces the DOM node
  const icons = useMemo(
    () =>
      Object.fromEntries(
        resorts.map((r, i) => [
          r.slug,
          signIcon(r, sides[r.slug] ?? 'right', r.slug === selectedSlug, i),
        ]),
      ),
    [resorts, sides, selectedSlug],
  )
  return resorts.map((resort) => {
    const selected = resort.slug === selectedSlug
    return (
      <Marker
        key={resort.slug}
        position={[resort.latitude, resort.longitude]}
        icon={icons[resort.slug]}
        title={resort.name}
        alt={resort.name}
        keyboard
        riseOnHover
        zIndexOffset={selected ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(resort.slug) }}
      />
    )
  })
}

// The share of the screen's height above the half-open sheet (lib/sheet.js)
const PHONE_MAP_SHOWS = 0.48

// Leaflet only notices the window resizing; this also catches the sidebar changing width
function KeepSize() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ debounceMoveend: true }))
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

// Southern Ontario, for when there are no resorts to fit the map around
const FALLBACK_VIEW = { center: [44.3, -79.6], zoom: 7 }

export function ResortMap({ resorts, selectedSlug, onSelect, phone = false, origin = null, route = null }) {
  // Only the first render's view is used: MapContainer ignores later changes
  const view = useMemo(
    () =>
      resorts.length
        ? { bounds: L.latLngBounds(resorts.map((r) => [r.latitude, r.longitude])) }
        : FALLBACK_VIEW,
    [resorts],
  )
  const selected = resorts.find((r) => r.slug === selectedSlug)
  const theme = useTheme()
  const snowReach = useDesignOption('snowReach')

  return (
    <div className="map-frame">
      <MapTintFilter key={theme} />
      <MapContainer
        className="map"
        {...view}
        // Extra room on the right: labels sit right of their dot by default
        // (on phones, the half-open sheet covers the bottom of the map)
        boundsOptions={
          phone
            ? { paddingTopLeft: [30, 50], paddingBottomRight: [30, window.innerHeight * 0.52 + 20] }
            : { paddingTopLeft: [60, 60], paddingBottomRight: [200, 60] }
        }
        zoomSnap={0.5}
        minZoom={6}
        maxZoom={13}
        scrollWheelZoom
        attributionControl={false}
      >
        {/* On phones the sheet covers the bottom, so the credits go top right */}
        <AttributionControl key={phone ? 'top' : 'bottom'} position={phone ? 'topright' : 'bottomright'} />
        <KeepSize />
        <TileLayer url={TILES} attribution={ATTRIBUTION} subdomains="abcd" />
        <RouteLayer origin={origin} route={route?.slug === selectedSlug ? route : null} />
        <PinGlows resorts={resorts} />
        <MapWeather intensity={mapSnow(selected)} resorts={resorts} reach={parseFloat(snowReach)} />
        <Labels resorts={resorts} selectedSlug={selectedSlug} onSelect={onSelect} origin={origin} />
        <FollowSelection
          latitude={selected?.latitude}
          longitude={selected?.longitude}
          phone={phone}
        />
      </MapContainer>
    </div>
  )
}
