import { SiteLogo } from '../components/SiteLogo.jsx'
import { SkyHeader } from '../components/SkyHeader.jsx'
import { ThemeSwitch } from '../components/ThemeSwitch.jsx'
import { CheckFirst } from '../components/CheckFirst.jsx'
import { formatDateKey } from '../lib/format.js'

// Change this date with the text. Each claim here is true of the code or comes from the
// company's own policy (D30). Anything that adds a service, saves something new in the
// browser or turns off Web Analytics has to change this page too.
export const PRIVACY_UPDATED = '2027-01-01'

// /privacy: what snowbelt collects, in plain words
export function Privacy() {
  return (
    <div className="page">
      <SkyHeader className="sky--page">
        <div className="sky__top">
          <SiteLogo />
          <ThemeSwitch />
        </div>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <ol>
            <li>
              <a href="/">Home</a>
            </li>
            <li aria-current="page">Privacy</li>
          </ol>
        </nav>
        <h1 className="snowy-name">Privacy</h1>
        <p className="page__area">What snowbelt collects, and what it doesn’t</p>
      </SkyHeader>
      <main className="page-text">
        <p className="page-text__lead">
          There are no accounts and no ads. snowbelt sets no cookies and never sells anything about
          you. It only uses your location if you turn it on.
        </p>

        <h2>Your location</h2>
        <ul>
          <li>snowbelt asks only after you choose “Use my location” or press the location button.</li>
          <li>Your browser rounds it to about 1 km before sending it anywhere.</li>
          <li>
            The rounded point goes to snowbelt’s server to get your drive times. The server passes it
            to <a href="https://heigit.org/privacy-policy/">openrouteservice</a>, which works out the
            route. They get the point, but not your IP address or anything else about you.
          </li>
          <li>
            Drive times for each rounded point are kept for up to a day, so the next person nearby
            gets them faster. They aren’t linked to you, and your location is never saved in
            snowbelt’s database.
          </li>
          <li>Your browser keeps the rounded point until you close the tab, so you aren’t asked again.</li>
        </ul>

        <h2>Saved in your browser</h2>
        <p>
          A few settings stay on your device and aren’t sent to snowbelt: light or dark mode, the
          sidebar’s width and whether it’s hidden, whether you closed the note under the map, and
          whether you’ve seen or answered the snowman. Clearing this site’s data in your browser removes them.
        </p>

        <h2>Counting visits</h2>
        <p>
          <a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</a> counts
          visits and shows totals such as which pages, countries and browsers they come from. It
          doesn’t use cookies, and Cloudflare says it doesn’t fingerprint people.
        </p>

        <h2>Companies that run parts of the site</h2>
        <p>
          Like any website, loading snowbelt shows your IP address to the companies that deliver it:
        </p>
        <ul>
          <li>
            <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a> delivers the pages.
          </li>
          <li>
            <a href="https://vercel.com/legal/privacy-notice">Vercel</a> runs snowbelt’s server. Its
            logs can include the address of each request. For drive times, that address contains your
            rounded location.
          </li>
          <li>
            <a href="https://carto.com/legal/basemap-terms/">CARTO</a> sends the map images. It says
            it shortens IP addresses in its logs and keeps them for 30 days.
          </li>
        </ul>

        <h2>If you send an email</h2>
        <p>
          It’s forwarded to a Gmail inbox. Your address and message are used only to reply and to fix
          what you reported.
        </p>

        <h2>Who runs snowbelt</h2>
        <p>
          snowbelt is a free personal project by a student in Ontario. To ask about your data, or to
          have an email you sent deleted, write to the address below.
        </p>
        <p className="muted">Last changed {formatDateKey(PRIVACY_UPDATED)}.</p>
      </main>
      <footer className="page__footer">
        <CheckFirst privacyLink={false} />
        <p>
          <a href="/resorts">All resort pages</a>
        </p>
      </footer>
    </div>
  )
}
