// The map pin and the lowercase wordmark; goes back to the list of all resorts.
// On the map it stays in the app (onHome); on a resort page it's a plain link home.
export function SiteLogo({ onHome }) {
  return (
    <a
      className="site-logo"
      href="/"
      onClick={
        onHome &&
        ((e) => {
          e.preventDefault()
          onHome()
        })
      }
    >
      <img className="site-logo__pin" src="/logo.svg" alt="" width="46" height="58" />
      <span className="wordmark">snowbelt</span>
    </a>
  )
}
