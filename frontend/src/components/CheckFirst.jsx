import { useSyncExternalStore } from 'react'

const CONTACT = 'hello@snowbeltski.com'

// False in the built page, true in the browser. Cloudflare rewrites email addresses it
// finds in the HTML it serves, to hide them from spammers, and React would then find a
// page that isn't the one it built. So the address is only added once the page is running.
const useInBrowser = () => useSyncExternalStore(() => () => {}, () => true, () => false)

// The last word wherever conditions are shown: check with the resort, and who to tell
// about a mistake (D29)
export function CheckFirst() {
  const inBrowser = useInBrowser()
  return (
    <div className="check-first">
      <p>Conditions change, so check with the resort before you drive.</p>
      {inBrowser && (
        <p>
          Something wrong? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
        </p>
      )}
    </div>
  )
}
