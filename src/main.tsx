import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useMenosMovimento } from '@/lib/useAparencia'
import App from './App'
import './index.css'

// Configurações > Aparência > Movimento (segue o "mostrar animações" do Windows, sempre menos ou normal) também no motion
const Movimento = ({ children }: { children: ReactNode }) => <MotionConfig reducedMotion={useMenosMovimento() ? 'always' : 'never'}>{children}</MotionConfig>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Movimento>
      <TooltipProvider delayDuration={150}>
        <App />
      </TooltipProvider>
    </Movimento>
  </StrictMode>,
)
