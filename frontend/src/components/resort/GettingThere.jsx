import { lazy, Suspense } from 'react'
import { formatDrive, tripText } from '../../lib/distance.js'
import { cityTrips, directionsUrl } from '../../lib/gettingThere.js'
import { useTrip } from '../../lib/useTrip.js'
import { ErrorBoundary } from '../ErrorBoundary.jsx'

const TripMap = lazy(() => import('./TripMap.jsx'))

const MESSAGES = {
  locating: 'Finding you…',
  loading: 'Working out your route…',
  denied: 'Location is off. You can allow it in your browser settings.',
  unavailable: 'Couldn’t get your location. Try again in a moment.',
}

// Drive times from nearby cities, built into the page. "Use my location" swaps them for
// the visitor's own drive and a small map of it. If that fails, the cities stay.
export function GettingThere({ facts, status: hillStatus }) {
  const [{ status, trip }, locate] = useTrip(facts)
  const busy = status === 'locating' || status === 'loading'
  const routed = trip?.minutes != null

  return (
    <div className="there">
      {/* First, so it stays put under the visitor's finger when what's below it changes */}
      <button
        type="button"
        className="there__locate"
        // aria-disabled, not disabled: a disabled button drops keyboard focus to the page
        onClick={busy ? undefined : locate}
        aria-disabled={busy}
      >
        {trip ? 'Update my location' : 'Use my location'}
      </button>
      {/* Always in the page, so screen readers announce what appears in it */}
      <div role="status">
        {MESSAGES[status] ? (
          <p className="there__message">{MESSAGES[status]}</p>
        ) : trip ? (
          <p className="trip__main">
            {tripText(trip)}
            {!routed && '. The road route isn’t loading right now.'}
          </p>
        ) : (
          <p className="there__message">
            See your own drive. Your location is rounded to about 1 km and kept only until you
            close this tab.
          </p>
        )}
      </div>

      {routed ? (
        <div className="there__map" role="group" aria-label={`Map of the road route to ${facts.name}`}>
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <TripMap
                key={`${trip.origin.lat},${trip.origin.lng}`}
                facts={facts}
                trip={trip}
                status={hillStatus}
              />
            </Suspense>
          </ErrorBoundary>
        </div>
      ) : (
        <table className="there__cities">
          <thead>
            <tr>
              <th scope="col">From</th>
              <th scope="col">Drive</th>
              <th scope="col">By road</th>
            </tr>
          </thead>
          <tbody>
            {cityTrips(facts.slug).map((city) => (
              <tr key={city.name}>
                <th scope="row">{city.name}</th>
                <td>{formatDrive(city.minutes).replace(' drive', '')}</td>
                <td>{city.km} km</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {routed && <p className="there__note there__hint">Use two fingers to move the map.</p>}
      <p className="there__note">
        {routed
          ? 'Estimated without traffic or winter roads.'
          : 'Estimated from each city’s centre, to the nearest 5 minutes, without traffic or winter roads.'}
      </p>
      <p>
        <a href={directionsUrl(facts)}>Directions in Google Maps</a>
      </p>
      <p className="there__note">
        Drive times © <a href="https://openrouteservice.org/">openrouteservice</a> by HeiGIT (
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>), data from{' '}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.
      </p>
    </div>
  )
}
