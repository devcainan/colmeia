import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { TooltipProvider } from '@/components/ui/tooltip'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* "mostrar animações" desligado no Windows também para as animações do motion */}
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={150}>
        <App />
      </TooltipProvider>
    </MotionConfig>
  </StrictMode>,
)
