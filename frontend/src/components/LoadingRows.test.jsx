import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LoadingRows } from './LoadingRows.jsx'

describe('LoadingRows', () => {
  it('has the asked number of rows and one spoken "Loading"', () => {
    const html = renderToString(<LoadingRows rows={3} />)
    expect(html.match(/class="loading-rows__row"/g)).toHaveLength(3)
    expect(html.match(/Loading/g)).toHaveLength(1)
  })
})
