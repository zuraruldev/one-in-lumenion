import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './gameplay.css'
import './flight.css'
import './results.css'
import './round-hub.css'
import './atmosphere.css'
import './motion-settings.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
