import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Fonts are bundled with the app (no request to Google)
import '@fontsource-variable/jost'
import './styles/leaflet.css'
import './styles/tokens.css'
import './styles/app.css'
import './styles/effects.css'
import './styles/snowman.css'
import './styles/loading.css'

import App from './App.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'
import { startThemeClock } from './lib/theme.js'

startThemeClock()

// Pause the falling snow and the aurora while the tab is hidden (effects.css)
document.addEventListener('visibilitychange', () => {
  document.documentElement.toggleAttribute('data-tab-hidden', document.hidden)
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
