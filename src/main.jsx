import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router'
import WhatsNew from './WhatsNew.jsx'
import { APP_VERSION, changelog } from './changelog'
import { SEEN_VERSION_KEY, entriesToShow, readStartup } from './whatsNew'

// Before the app saves anything: has this device opened Playdex before, and which version did it last see?
const startup = readStartup(localStorage)
const whatsNew = entriesToShow(changelog, startup.seenVersion, startup.hasSavedData)
// Nothing to show (a first visit, or already up to date): remember this version straight away
if (whatsNew.length === 0) {
  localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
    <WhatsNew entries={whatsNew} />
  </StrictMode>,
)
