import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LoadingRows, LoadingScreen } from './Loading.jsx'

describe('LoadingScreen', () => {
  const html = renderToString(<LoadingScreen />)

  it('says it is loading, and whose site this is', () => {
    expect(html).toMatch(/role="status"[^>]*>Loading…/)
    expect(html).toContain('snowbelt')
  })

  it('draws all three ridges from the header art, closed so the copies join', () => {
    for (const name of ['far', 'middle', 'near']) expect(html).toContain(`ridge--${name}`)
    expect(html.match(/H380V200Z/g)).toHaveLength(12) // 3 ridges, 4 copies each
  })

  it('hides the drawing from screen readers', () => {
    expect(html).toMatch(/class="ride" aria-hidden="true"/)
  })
})

describe('LoadingRows', () => {
  it('has the asked number of rows and one spoken "Loading"', () => {
    const html = renderToString(<LoadingRows rows={3} />)
    expect(html.match(/class="loading-rows__row"/g)).toHaveLength(3)
    expect(html.match(/Loading/g)).toHaveLength(1)
  })
})
