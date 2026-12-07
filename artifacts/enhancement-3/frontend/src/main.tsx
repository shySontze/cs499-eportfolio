import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerAppNotifications } from '@/app/notifications/registerNotifications'
import { ThemeProvider } from '@/infra/theme-provider/ThemeProvider'
import './index.css'
import App from './App'

registerAppNotifications()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)
