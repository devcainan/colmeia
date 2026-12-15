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
  // allowedHosts: quem confere o nome do site é a Colmeia (servidor/acesso.mjs), que aceita um domínio novo sem reiniciar
  server: { host: true, allowedHosts: true, port: porta, strictPort: true, watch: { ignored: ['**/servidor/**', '**/.canvas.json', '**/.regras.md', '**/.canvas-imagens/**', '**/.cotacao', '**/.postgres/**', '**/*.log', '**/docs/**'] } },
  preview: { host: true, allowedHosts: true, port: porta, strictPort: true },
})
