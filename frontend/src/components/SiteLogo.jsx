// The map pin and the lowercase wordmark; goes back to the list of all resorts
export function SiteLogo({ onHome }) {
  return (
    <a
      className="site-logo"
      href="/"
      onClick={(e) => {
        e.preventDefault()
        onHome()
      }}
    >
      <img className="site-logo__pin" src="/logo.svg" alt="" width="46" height="58" />
      <span className="wordmark">snowbelt</span>
    </a>
  )
}
