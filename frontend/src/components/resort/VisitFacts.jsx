import { useSyncExternalStore } from 'react'
import { formatDateKey, torontoDateKey } from '../../lib/format.js'
import { periodOn, periodText } from '../../lib/visitHours.js'

const OFFERS = {
  night: 'Night skiing',
  park: 'Terrain park',
  tubing: 'Snow tubing',
  rentals: 'Rentals',
  lessons: 'Lessons',
}

// Today's Toronto date in the browser, and null in the built page. React first draws what
// was built, then draws again with the date, so the two always match.
const useToday = () => useSyncExternalStore(() => () => {}, () => torontoDateKey(new Date()), () => null)

// Today's posted hours and what the hill offers, from resortFacts.js (D5). Shared by the
// page and the map's panel. Anything their site doesn't say is left out, never "no".
export function VisitFacts({ facts }) {
  const { visit } = facts
  const today = useToday()
  const period = periodOn(visit?.periods, today)
  const dates = period && periodText(period)
  const offers = Object.keys(OFFERS).filter((key) => visit?.offers.includes(key))
  return (
    <>
      {period ? (
        <>
          <dl className="visit-hours">
            {period.hours.map(([days, times]) => (
              <div key={days}>
                <dt>{days}</dt>
                <dd>{times}</dd>
              </div>
            ))}
          </dl>
          <p className="visit-source">
            {dates && `Posted for ${dates}. `}
            From <a href={visit.hoursUrl}>their hours page</a> on {formatDateKey(visit.readOn)}. Holidays
            and weather change them.
          </p>
        </>
      ) : (
        <p>
          Hours change through the season.{' '}
          <a href={visit?.hoursUrl ?? facts.websiteUrl}>Check their site</a> before you go.
        </p>
      )}
      {offers.length > 0 && (
        <ul className="visit-offers">
          {offers.map((key) => (
            <li key={key}>{OFFERS[key]}</li>
          ))}
          {visit.noTubing && <li>No snow tubing</li>}
        </ul>
      )}
    </>
  )
}
