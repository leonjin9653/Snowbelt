import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { renderIndex, renderResort } from '../pages/render.jsx'
import { CheckFirst } from './CheckFirst.jsx'

const CAUTION = 'Conditions change, so check with the resort before you drive.'

describe('CheckFirst', () => {
  it('tells people to check with the resort', () => {
    expect(renderToString(<CheckFirst />)).toContain(CAUTION)
  })

  it('is on every built page, without the address: Cloudflare would rewrite it', () => {
    for (const html of [renderIndex(), renderResort('glen-eden'), renderResort('blue-mountain')]) {
      expect(html).toContain(CAUTION)
      expect(html).not.toContain('@snowbeltski.com')
    }
  })
})
