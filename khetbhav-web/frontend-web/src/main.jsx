import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { bootstrapAuth } from './services/auth/authService'

// Resolve authentication before the first data request fires, so the API
// client has a bearer token when the contexts mount.
bootstrapAuth().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
