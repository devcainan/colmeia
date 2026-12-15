import { useCallback, useEffect, useState } from 'react'
import { enviar } from './dados'

/** Como esta página está na Colmeia: de onde veio, se já há contas e com qual ela entrou. */
export type Entrada = {
  contas: boolean
  via: 'pc' | 'rede' | 'dominio'
  entra: boolean
  dono: boolean
  pessoa: { id: string; nome: string; login: string } | null
  banco: { pronto: boolean; erro: string | null }
}

/** O convite vem depois do #: o navegador não o manda ao servidor, então não fica em registro nenhum. */
export const conviteDoEndereco = () => /^#convite=([\w-]+)$/.exec(location.hash)?.[1] ?? null

export function useEntrada() {
  const [entrada, setEntrada] = useState<Entrada | null>(null)
  const ler = useCallback(() => enviar<Entrada>('GET', '/api/entrar').then(setEntrada).catch(() => {}), [])
  useEffect(() => { void ler() }, [ler])
  // o Postgres liga junto com a Colmeia e leva alguns segundos na primeira vez
  const ligando = !!entrada && !entrada.banco.pronto && !entrada.banco.erro
  useEffect(() => {
    if (!ligando) return
    const id = setInterval(() => void ler(), 2000)
    return () => clearInterval(id)
  }, [ligando, ler])
  return { entrada, ler }
}
