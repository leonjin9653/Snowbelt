import { describe, expect, it } from 'vitest'
import { headersFile, inlineScriptHashes } from './headers.js'

const HTML = `<script>alert(1)</script><script type="module" src="/a.js"></script><script type="application/json">{}</script>`

describe('headersFile', () => {
  it('hashes inline code only, not data or linked files', () => {
    // echo -n 'alert(1)' | openssl dgst -sha256 -binary | base64
    expect(inlineScriptHashes(HTML)).toEqual(["'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"])
  })

  it('allows the API’s origin, without its path, and nothing for a local path', () => {
    expect(headersFile({ html: HTML, apiUrl: 'https://api.example.com/v1/' })).toContain("connect-src 'self' https://api.example.com;")
    expect(headersFile({ html: HTML, apiUrl: '/live-api' })).toContain("connect-src 'self';")
  })

  it('blocks what the policy leaves out, and lets Cloudflare’s analytics script in', () => {
    const file = headersFile({ html: HTML, apiUrl: '/live-api' })
    expect(file).toContain("  Content-Security-Policy: default-src 'self';")
    expect(file).toContain("script-src 'self' https://static.cloudflareinsights.com 'sha256-")
  })

  it('stays under Cloudflare’s 2,000 characters a line', () => {
    const lines = headersFile({ html: HTML, apiUrl: 'https://snowbelt-api.vercel.app' }).split('\n')
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThan(2000)
  })
})
