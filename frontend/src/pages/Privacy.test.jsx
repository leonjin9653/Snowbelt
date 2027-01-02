import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { renderIndex, renderPrivacy, renderResort } from './render.jsx'

const html = renderPrivacy()

it('is a full page without JavaScript, with no email address for Cloudflare to rewrite', () => {
  expect(html.match(/<h1/g)).toHaveLength(1)
  expect(html).toContain('a student in Ontario')
  expect(html).not.toContain('@snowbeltski.com')
})

it('is linked from every kind of built page', () => {
  for (const page of [renderIndex(), renderResort('moonstone'), renderResort('blue-mountain')]) {
    expect(page).toContain('href="/privacy"')
  }
})

// Adding to what the browser keeps means changing the page, and then this list
it('covers every key the site saves in the browser', () => {
  const keys = ['place', 'remember', 'sidebar', 'theme'].flatMap((file) => {
    const code = readFileSync(new URL(`../lib/${file}.js`, import.meta.url), 'utf8')
    return [...code.matchAll(/_KEY = '(snowbelt-[a-z-]+)'/g)].map((m) => m[1])
  })
  expect(keys.sort()).toEqual([
    'snowbelt-place',
    'snowbelt-sidebar-hidden',
    'snowbelt-sidebar-width',
    'snowbelt-snowman-answered',
    'snowbelt-snowman-shown',
    'snowbelt-sources-note-hidden',
    'snowbelt-theme',
  ])
})
