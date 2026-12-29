import { SiteLogo } from '../components/SiteLogo.jsx'
import { SkyHeader } from '../components/SkyHeader.jsx'
import { ThemeSwitch } from '../components/ThemeSwitch.jsx'

// /resorts: a plain list of every resort page, for people and search engines alike
export function ResortIndex({ resorts }) {
  const sorted = [...resorts].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="page">
      <SkyHeader className="sky--page" aurora={false}>
        <div className="sky__top">
          <SiteLogo />
          <ThemeSwitch />
        </div>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <ol>
            <li>
              <a href="/">Home</a>
            </li>
            <li aria-current="page">Resorts</li>
          </ol>
        </nav>
        <h1 className="snowy-name">Resorts</h1>
        <p className="page__area">Southern Ontario ski hills on snowbelt</p>
      </SkyHeader>
      <main className="page-index">
        <ul>
          {sorted.map((r) => (
            <li key={r.slug}>
              <a href={`/resorts/${r.slug}`}>{r.name}</a>
              <span className="muted">{r.area}</span>
            </li>
          ))}
        </ul>
        <p>
          <a href="/">See them all on the map</a>
        </p>
      </main>
      <footer className="page__footer">
        <p>
          snowbelt isn’t affiliated with any of these resorts. Conditions change, so check with the
          resort before you drive.
        </p>
      </footer>
    </div>
  )
}
