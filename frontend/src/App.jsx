import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { fetchResorts, prefetchResort } from './api.js'
import { BottomSheet, PHONE_QUERY } from './components/BottomSheet.jsx'
import { FogIntro } from './components/FogIntro.jsx'
import { LoadingScreen } from './components/Loading.jsx'
import { ListHeader, ResortList } from './components/ResortList.jsx'
import { ResortMap } from './components/ResortMap.jsx'
import { ResortPanel } from './components/ResortPanel.jsx'
import { DesignSwitcher } from './dev/DesignSwitcher.jsx'
import { useDesignOption } from './dev/designOptions.js'
import { useDistances } from './lib/useDistances.js'
import { playSnowTransition } from './lib/snowTransition.js'
import { useMediaQuery } from './lib/useMediaQuery.js'
import { useReducedMotion } from './lib/useReducedMotion.js'
import { useSelectedSlug } from './lib/useSelectedSlug.js'

const REFRESH_AFTER_MS = 15 * 60 * 1000

export default function App() {
  const [resorts, setResorts] = useState(null)
  const [error, setError] = useState(null)
  // When the list last loaded. State, not a ref, so the open panel can refresh with it.
  const [loadedAt, setLoadedAt] = useState(0)
  const [selectedSlug, select] = useSelectedSlug()
  const [location, locate] = useDistances(resorts)
  // The first-visit loading screen: 'loading', then 'fog' once data arrives, then 'done'
  const [intro, setIntro] = useState('loading')
  const reduced = useReducedMotion()
  const fogLength = useDesignOption('fogLength')
  const endIntro = useCallback(() => setIntro('done'), [])
  // Phones: the list or panel is a bottom sheet over the map, opening at half height
  const phone = useMediaQuery(PHONE_QUERY)
  const [sheetStop, setSheetStop] = useState('half')
  const sideRef = useRef(null)
  const canvasRef = useRef(null)

  // Picking a resort (or going back to the list) plays the words-to-snow change.
  // The details start loading now; the content swaps halfway, inside flushSync so
  // React draws it while the misty sky hides the panel. The Back button skips this.
  const choose = useCallback(
    (next) => {
      setSheetStop('half') // choosing a hill (or going back) shows half the sheet
      if ((next ?? null) === selectedSlug) return
      if (next) prefetchResort(next)
      const side = sideRef.current
      const canvas = canvasRef.current
      if (!side || !canvas) return select(next)
      playSnowTransition(side, canvas, () => flushSync(() => select(next)))
    },
    [select, selectedSlug],
  )

  const load = useCallback(() => {
    return fetchResorts()
      .then((data) => {
        setResorts(data)
        setLoadedAt(Date.now())
      })
      .catch((e) => setError(e))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Coming back to the tab after a while? Get fresh conditions.
  useEffect(() => {
    const onVisible = () => {
      const old = Date.now() - loadedAt > REFRESH_AFTER_MS
      if (document.visibilityState === 'visible' && loadedAt && old) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load, loadedAt])

  // Data (or an error) has arrived: lift the fog, or with less motion just show the page
  const ready = Boolean(resorts || error)
  if (ready && intro === 'loading') setIntro(reduced || error ? 'done' : 'fog')

  const loadingScreen =
    intro === 'done' ? null : (
      <FogIntro lifting={intro === 'fog'} length={fogLength} onDone={endIntro}>
        <LoadingScreen />
      </FogIntro>
    )
  if (!ready) return loadingScreen

  // Sources: under the page on desktop, at the end of the sheet on phones
  const credit = (
    <footer className="site-footer">
      <p>
        Snow reports from each resort’s website. Weather from{' '}
        <a href="https://open-meteo.com/">Open-Meteo</a>.
      </p>
    </footer>
  )

  const summary = resorts?.find((r) => r.slug === selectedSlug)

  return (
    <div className={`app${intro === 'fog' ? ' app--intro' : ''}`} style={{ '--fog-length': fogLength }}>
      <main className="layout">
        <div className="map-area">
          {resorts && (
            <ResortMap
              resorts={resorts}
              selectedSlug={selectedSlug}
              onSelect={choose}
              phone={phone}
            />
          )}
        </div>

        <BottomSheet phone={phone} stop={sheetStop} onStop={setSheetStop}>
        <aside className="side" ref={sideRef} data-scroll>
          {!selectedSlug || (error && !resorts) ? (
            <ListHeader resorts={resorts} onHome={() => choose(null)} />
          ) : null}
          {error && !resorts ? (
            <div className="error-note" role="alert">
              <p>Can’t load conditions right now. Check your connection, then try again.</p>
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  load()
                }}
              >
                Try again
              </button>
            </div>
          ) : selectedSlug ? (
            <ResortPanel
              key={selectedSlug}
              slug={selectedSlug}
              summary={summary}
              refreshedAt={loadedAt}
              distance={location.distances?.[selectedSlug]}
              onClose={() => choose(null)}
              onHome={() => choose(null)}
            />
          ) : (
            <ResortList
              resorts={resorts}
              onSelect={choose}
              distances={location.distances}
              locationStatus={location.status}
              onLocate={locate}
            />
          )}
          {phone && credit}
        </aside>
        <canvas className="snow-canvas" ref={canvasRef} aria-hidden="true" />
        </BottomSheet>
      </main>

      {import.meta.env.DEV && <DesignSwitcher />}

      {!phone && credit}
      {loadingScreen}
    </div>
  )
}
