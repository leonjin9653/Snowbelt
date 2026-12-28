import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Fonts are bundled with the app (no request to Google)
import '@fontsource-variable/jost'
import 'leaflet/dist/leaflet.css'
import './styles/tokens.css'
import './styles/app.css'
import './styles/effects.css'

import App from './App.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'
import { startThemeClock } from './lib/theme.js'

startThemeClock()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
