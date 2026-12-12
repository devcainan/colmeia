import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const aqui = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// a landing roda à parte da Colmeia (5190) e usa o node_modules da raiz
export default defineConfig({
  root: aqui('.'),
  base: '/colmeia/',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': aqui('./src') } },
  // cache próprio: o padrão (node_modules/.vite) é o da Colmeia rodando e trocá-lo derrubaria a página dela
  cacheDir: aqui('../node_modules/.vite-site'),
  build: { outDir: aqui('./dist'), emptyOutDir: true },
  server: { port: 5200, strictPort: true },
  preview: { port: 5200, strictPort: true },
})
