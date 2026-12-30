import { SiteLogo } from '../components/SiteLogo.jsx'
import { SkyHeader } from '../components/SkyHeader.jsx'
import { ThemeSwitch } from '../components/ThemeSwitch.jsx'

// 404.html: Cloudflare Pages sends it, with a real 404 status, for any address that
// doesn't exist
export function NotFound() {
  return (
    <div className="page">
      <SkyHeader className="sky--page">
        <div className="sky__top">
          <SiteLogo />
          <ThemeSwitch />
        </div>
        <h1 className="snowy-name">Page not found</h1>
        <p className="page__area">There’s nothing at this address.</p>
      </SkyHeader>
      <main className="page-index">
        <p>The link may be old or mistyped. Try one of these:</p>
        <ul>
          <li>
            <a href="/">Conditions on the map</a>
          </li>
          <li>
            <a href="/resorts">All resort pages</a>
          </li>
        </ul>
      </main>
    </div>
  )
}
