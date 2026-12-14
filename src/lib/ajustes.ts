import { useEffect, useState } from 'react'
import { enviar } from './dados'
import type { Ajustes } from './tipos'

/** Tipo de uma parte dos ajustes: só o que mudou vai para o servidor. */
export type ParteDosAjustes = { [K in keyof Ajustes]?: Partial<Ajustes[K]> }

/** Grava parte dos ajustes de todos os aparelhos; o servidor valida e a mudança volta pelo /api/eventos. */
export const gravarAjustes = (parte: ParteDosAjustes) => enviar<Ajustes>('PUT', '/api/ajustes', parte)

// ---------- preferências deste aparelho (localStorage) ----------

const AVISO = 'painel-preferencia'
const chaveDe = (nome: string) => `painel-pref-${nome}`

/** Lê uma preferência deste aparelho fora do React (com o padrão se não houver ou estiver estragada). */
export function lerPreferencia<T>(nome: string, padrao: T): T {
  try {
    const s = localStorage.getItem(chaveDe(nome))
    return s === null ? padrao : (JSON.parse(s) as T)
  } catch { return padrao }
}

export function gravarPreferencia<T>(nome: string, valor: T) {
  try { localStorage.setItem(chaveDe(nome), JSON.stringify(valor)) } catch { /* sem armazenamento */ }
  window.dispatchEvent(new CustomEvent(AVISO, { detail: nome }))
}

/** Preferência deste aparelho: muda em todo componente que a usa, nesta aba e nas outras do mesmo navegador. */
export function usePreferencia<T>(nome: string, padrao: T): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => lerPreferencia(nome, padrao))
  useEffect(() => {
    const ler = () => setValor(lerPreferencia(nome, padrao))
    const aqui = (e: Event) => { if ((e as CustomEvent).detail === nome) ler() }
    const outraAba = (e: StorageEvent) => { if (e.key === chaveDe(nome)) ler() }
    window.addEventListener(AVISO, aqui)
    window.addEventListener('storage', outraAba)
    return () => { window.removeEventListener(AVISO, aqui); window.removeEventListener('storage', outraAba) }
    // o padrão é fixo por nome: objeto novo a cada render não deve reler
  }, [nome])
  return [valor, (v: T) => gravarPreferencia(nome, v)]
}

// ---------- título da aba do navegador ----------

const partes: { nome: string; esperando: number } = { nome: '', esperando: 0 }

/** Título da aba: "(2) Escritório · Colmeia". Aparência dá o nome; Avisos dá o número de quem espera. */
export function definirTitulo(p: Partial<typeof partes>) {
  Object.assign(partes, p)
  const base = partes.nome ? `${partes.nome} · Colmeia` : 'Colmeia'
  document.title = partes.esperando > 0 ? `(${partes.esperando}) ${base}` : base
}

