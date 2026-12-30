import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useMemo } from 'react'
import { AttributionControl, MapContainer, Marker, TileLayer } from 'react-leaflet'
import { TILE_CREDIT, TILES } from '../../lib/mapTiles.js'
import { useTheme } from '../../lib/useTheme.js'
import { MapTintFilter } from '../MapTint.jsx'
import { RouteLayer } from '../RouteLayer.jsx'

const icon = (html) => L.divIcon({ className: 'map-marker-icon', iconSize: [0, 0], html })

// A small, still picture of the road route: it doesn't drag or zoom, so it can't catch
// a thumb that's scrolling the page. GettingThere.jsx loads this file (and Leaflet with
// it) only once there's a route to draw, so other visitors never download it.
export default function TripMap({ facts, trip, status }) {
  const theme = useTheme()
  const { origin, line } = trip
  const hill = [facts.latitude, facts.longitude]
  // "You" goes on the side away from the hill, clear of the route
  const side = origin.lat > facts.latitude ? 'above' : 'below'
  const icons = useMemo(
    () => ({
      hill: icon(`<span class="map-marker map-marker--${status}"><span class="map-marker__dot"></span></span>`),
      you: icon(`<span class="map-marker map-marker--${side}"><span class="map-marker__sign about-here">You</span></span>`),
    }),
    [side, status],
  )

  return (
    <div className="map-frame">
      <MapTintFilter key={theme} />
      <MapContainer
        className="map"
        bounds={L.latLngBounds([...line, hill, [origin.lat, origin.lng]])}
        boundsOptions={{ paddingTopLeft: [36, 44], paddingBottomRight: [36, 64] }}
        maxZoom={13}
        zoomSnap={0.25}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        touchZoom={false}
        doubleClickZoom={false}
        scrollWheelZoom={false}
        boxZoom={false}
        keyboard={false}
      >
        {/* No "Leaflet" prefix, so the credits fit on one line */}
        <AttributionControl prefix={false} />
        <TileLayer url={TILES} attribution={TILE_CREDIT} subdomains="abcd" />
        <RouteLayer origin={origin} route={trip} />
        <Marker position={hill} icon={icons.hill} interactive={false} keyboard={false} />
        <Marker position={[origin.lat, origin.lng]} icon={icons.you} interactive={false} keyboard={false} />
      </MapContainer>
    </div>
  )
}
