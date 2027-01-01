import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Site } from './Site'
import '@fontsource-variable/figtree'
import './styles/tokens.css'
import './styles/app.css'

// The page scrolls inside this element, so the keyboard must start there. Tab still goes to the first link.
const root = document.getElementById('root')!
root.tabIndex = -1
root.focus({ preventScroll: true })

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <Site />
    </ErrorBoundary>
  </StrictMode>,
)
