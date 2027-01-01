import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { fetchResorts, prefetchResort } from './api.js'
import { BottomSheet, PHONE_QUERY } from './components/BottomSheet.jsx'
import { FogIntro } from './components/FogIntro.jsx'
import { LoadingScreen } from './components/Loading.jsx'
import { LocateButton } from './components/LocateButton.jsx'
import { LocationSnowman } from './components/LocationSnowman.jsx'
import { SidebarControls } from './components/SidebarControls.jsx'
import { ListHeader, ResortList } from './components/ResortList.jsx'
import { ResortMap } from './components/ResortMap.jsx'
import { ResortPanel } from './components/ResortPanel.jsx'
import { ErrorNote } from './components/resort/ErrorNote.jsx'
import { formatClock } from './lib/format.js'
import { saveSnowmanAnswered, snowmanHasAsked } from './lib/place.js'
import { useDistances } from './lib/useDistances.js'
import { playSnowTransition } from './lib/snowTransition.js'
import { useMediaQuery } from './lib/useMediaQuery.js'
import { useReducedMotion } from './lib/useReducedMotion.js'
import { useRoute } from './lib/useRoute.js'
import {
  readHidden,
  readNoteHidden,
  readWidth,
  saveHidden,
  saveNoteHidden,
  saveWidth,
} from './lib/sidebar.js'
import { useListPlace } from './lib/useListPlace.js'
import { useSelectedSlug } from './lib/useSelectedSlug.js'

const REFRESH_AFTER_MS = 15 * 60 * 1000
const FOG_LENGTH = '2.2s' // the first-load fog, from data arriving to a clear map

// Dev only: ?loading=hold keeps the loading screen up, to look at it
const HOLD_LOADING =
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('loading') === 'hold'

export default function App() {
  const [resorts, setResorts] = useState(null)
  const [error, setError] = useState(null)
  const [trying, setTrying] = useState(false)
  // When the list last loaded. State, not a ref, so the open panel can refresh with it.
  const [loadedAt, setLoadedAt] = useState(0)
  const [selectedSlug, select] = useSelectedSlug()
  const [location, locate] = useDistances(resorts)
  const { route } = useRoute(location.origin, selectedSlug)
  // The first-visit loading screen: 'loading', then 'fog' once data arrives, then 'done'
  const [intro, setIntro] = useState('loading')
  const reduced = useReducedMotion()
  const endIntro = useCallback(() => setIntro('done'), [])
  // Phones: the list or panel is a bottom sheet over the map, opening at half height
  const phone = useMediaQuery(PHONE_QUERY)
  const [sheetStop, setSheetStop] = useState('half')
  // Desktop: the sidebar can be made wider or narrower, or hidden (remembered)
  const [sideWidth, setSideWidth] = useState(readWidth)
  const [sideHidden, setSideHidden] = useState(readHidden)
  const [resizing, setResizing] = useState(false)
  const hideSide = useCallback((hidden) => {
    setSideHidden(hidden)
    saveHidden(hidden)
  }, [])
  // Remembered once it settles: after a drag ends, or after each arrow-key step
  useEffect(() => {
    if (!resizing) saveWidth(sideWidth)
  }, [sideWidth, resizing])
  const [noteHidden, setNoteHidden] = useState(readNoteHidden)
  // The snowman asks once, and never while this tab already has a location (D30)
  const [snowmanAsked, setSnowmanAsked] = useState(snowmanHasAsked)
  const snowmanDone = useCallback(() => setSnowmanAsked(true), [])
  const canvasRef = useRef(null)
  const [sideRef, keepListPlace] = useListPlace(selectedSlug)

  // Picking a resort (or going back to the list) plays the words-to-snow change.
  // The details start loading now; the content swaps halfway, inside flushSync so
  // React draws it while the misty sky hides the panel. The Back button skips this.
  const choose = useCallback(
    (next) => {
      setSheetStop('half') // choosing a hill (or going back) shows half the sheet
      if (next && sideHidden) hideSide(false) // and a hidden sidebar opens to show it
      if ((next ?? null) === selectedSlug) return
      if (next) prefetchResort(next)
      const side = sideRef.current
      const canvas = canvasRef.current
      if (!side || !canvas || (sideHidden && !phone)) return select(next)
      playSnowTransition(side, canvas, () => flushSync(() => select(next)))
    },
    [select, selectedSlug, sideHidden, hideSide, phone, sideRef],
  )

  const load = useCallback(() => {
    return fetchResorts()
      .then((data) => {
        setResorts(data)
        setLoadedAt(Date.now())
        setError(null)
      })
      .catch((e) => setError(e))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // The error stays up until the new answer comes, so the page is never blank
  const retry = () => {
    setTrying(true)
    load().finally(() => setTrying(false))
  }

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
  if (ready && intro === 'loading' && !HOLD_LOADING) setIntro(reduced || error ? 'done' : 'fog')

  const loadingScreen =
    intro === 'done' ? null : (
      // The key keeps it the same element once the page appears under it, so the ride
      // carries on into the fog instead of starting over
      <FogIntro key="intro" lifting={intro === 'fog'} length={FOG_LENGTH} onDone={endIntro}>
        <LoadingScreen />
      </FogIntro>
    )
  if (!ready) return <div className="app">{loadingScreen}</div>

  // Sources: under the page on desktop, at the end of the sheet on phones
  // Closing it is remembered; the credits stay in the map's corner and each resort's panel
  const credit = noteHidden ? null : (
    <footer className="site-footer">
      <p>
        Snow reports from each resort’s website. Weather from{' '}
        <a href="https://open-meteo.com/">Open-Meteo</a>.
      </p>
      <button
        type="button"
        className="site-footer__close"
        aria-label="Close this note"
        title="Close this note"
        onClick={() => {
          setNoteHidden(true)
          saveNoteHidden()
        }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </footer>
  )

  // The snowman asks once, after the fog has lifted. Using the location button counts
  // as an answer too.
  const locateFromButton = () => {
    saveSnowmanAnswered()
    snowmanDone()
    locate()
  }
  const snowman =
    !snowmanAsked && intro === 'done' && resorts?.length > 0 ? (
      <LocationSnowman onLocate={locate} onDone={snowmanDone} />
    ) : null

  const summary = resorts?.find((r) => r.slug === selectedSlug)

  return (
    <div className={`app${intro === 'fog' ? ' app--intro' : ''}`} style={{ '--fog-length': FOG_LENGTH }}>
      <main
        className={[
          'layout',
          !phone && sideHidden && 'layout--side-hidden',
          resizing && 'layout--resizing',
        ]
          .filter(Boolean)
          .join(' ')}
        style={phone ? undefined : { '--list-width': sideHidden ? '0px' : `${sideWidth}px` }}
      >
        <h1 className="visually-hidden">snowbelt: ski conditions in southern Ontario</h1>
        <div className="map-area">
          {resorts && (
            <ResortMap
              resorts={resorts}
              selectedSlug={selectedSlug}
              onSelect={choose}
              phone={phone}
              origin={location.origin}
              route={route}
            />
          )}
          {resorts && <LocateButton status={location.status} quiet={location.quiet} onLocate={locateFromButton} />}
          {snowman}
        </div>

        <BottomSheet phone={phone} stop={sheetStop} onStop={setSheetStop}>
        <aside className="side" ref={sideRef} onScroll={keepListPlace} data-scroll inert={!phone && sideHidden}>
          {!selectedSlug || (error && !resorts) ? (
            <ListHeader resorts={resorts} onHome={() => choose(null)} />
          ) : null}
          {error && !resorts ? (
            <ErrorNote onRetry={retry} trying={trying} />
          ) : selectedSlug ? (
            <ResortPanel
              key={selectedSlug}
              slug={selectedSlug}
              summary={summary}
              refreshedAt={loadedAt}
              distance={location.distances?.[selectedSlug]}
              route={route}
              onClose={() => choose(null)}
              onHome={() => choose(null)}
            />
          ) : (
            <ResortList
              resorts={resorts}
              onSelect={choose}
              distances={location.distances}
              locationStatus={location.status}
              notice={error && `Couldn’t refresh. These conditions are from ${formatClock(loadedAt)}.`}
            />
          )}
          {phone && credit}
        </aside>
        <canvas className="snow-canvas" ref={canvasRef} aria-hidden="true" />
        {!phone && (
          <SidebarControls
            width={sideWidth}
            hidden={sideHidden}
            onWidth={setSideWidth}
            onResizing={setResizing}
            onHidden={hideSide}
          />
        )}
        </BottomSheet>
      </main>

      {!phone && credit}
      {loadingScreen}
    </div>
  )
}
