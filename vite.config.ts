import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { painelAgentes } from './servidor/plugin.mjs'
import { ajustes } from './servidor/ajustes.mjs'

// PAINEL_PORTA (a Colmeia de teste sobe com 5191) ou a porta das Configurações > Acesso, que vale ao reiniciar
const porta = Number(process.env.PAINEL_PORTA) || ajustes().acesso.porta || 5190

export default defineConfig({
  plugins: [react(), tailwindcss(), painelAgentes()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // estado do canvas, imagens, cotação e log mudam o tempo todo: não podem recarregar a página
  server: { host: true, port: porta, strictPort: true, watch: { ignored: ['**/servidor/**', '**/.canvas.json', '**/.regras.md', '**/.canvas-imagens/**', '**/.cotacao', '**/*.log', '**/docs/**'] } },
  preview: { host: true, port: porta, strictPort: true },
})
