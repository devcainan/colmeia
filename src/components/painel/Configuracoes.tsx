import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { enviar } from '@/lib/dados'
import type { EstadoCanvas } from '@/lib/tipos'

const MAXIMO = 20000

/** Regras do MCP que vão em toda sessão aberta pela Colmeia, e a passagem automática de contexto. */
export function Configuracoes({ handoff }: { handoff: EstadoCanvas['handoff'] }) {
  const [salvas, setSalvas] = useState<string | null>(null)
  const [padrao, setPadrao] = useState('')
  const [regras, setRegras] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [limite, setLimite] = useState(String(Math.round(handoff.limite / 1000)))
  useEffect(() => setLimite(String(Math.round(handoff.limite / 1000))), [handoff.limite])

  useEffect(() => {
    enviar<{ regras: string; padrao: string }>('GET', '/api/config')
      .then((c) => { setSalvas(c.regras); setRegras(c.regras); setPadrao(c.padrao) })
      .catch((e) => setErro((e as Error).message))
  }, [])

  const salvar = async () => {
    setErro(null)
    try {
      await enviar('PUT', '/api/config', { regras })
      // vazio volta ao padrão no servidor: mostra o que ficou valendo
      const t = regras.trim() ? regras : padrao
      setRegras(t)
      setSalvas(t)
      setAviso('Salvo.')
      setTimeout(() => setAviso(null), 2500)
    } catch (e) { setErro((e as Error).message) }
  }
  const gravarHandoff = (h: Partial<EstadoCanvas['handoff']>) => void enviar('PUT', '/api/canvas', { handoff: { ...handoff, ...h } }).catch(() => {})

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <CardHeader>
          <CardTitle>Regras do MCP</CardTitle>
          <CardDescription>Como os agentes usam o canvas (notas, checklists, Git, páginas, trabalhadores). Vão para todo Claude e Codex que a Colmeia abrir.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Textarea value={regras} onChange={(e) => setRegras(e.target.value)} disabled={salvas === null} spellCheck={false}
            className="h-[28rem] resize-y font-mono text-xs leading-relaxed" aria-label="Regras do MCP" />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void salvar()} disabled={salvas === null || regras === salvas || regras.length > MAXIMO}>Salvar</Button>
            <Button size="sm" variant="outline" onClick={() => setRegras(padrao)} disabled={salvas === null || regras === padrao}>Voltar ao padrão</Button>
            <span className={`ml-auto font-mono text-[11px] ${regras.length > MAXIMO ? 'text-destructive' : 'text-muted-foreground'}`}>{regras.length} / {MAXIMO}</span>
          </div>
          <p className="text-xs text-muted-foreground">Valem para as sessões que a Colmeia abrir depois de salvar. As já abertas seguem com as regras de quando abriram.</p>
          {aviso && <p className="text-xs" style={{ color: 'var(--ok)' }}>{aviso}</p>}
          {erro && <p className="text-xs text-destructive">{erro}</p>}
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader>
          <CardTitle>Passagem automática de contexto</CardTitle>
          <CardDescription>Quando um Claude do canvas passa do limite e para, ele escreve um resumo .md e continua num chat novo, no mesmo nó. Vale para o líder e para os trabalhadores.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={handoff.ligado} onChange={(e) => gravarHandoff({ ligado: e.target.checked })} />Ligada</label>
          <div className="grid gap-1"><Label htmlFor="limite-handoff" className="text-xs">Limite (mil tokens)</Label>
            <Input id="limite-handoff" type="number" min={50} max={950} step={50} value={limite} onChange={(e) => setLimite(e.target.value)}
              onBlur={() => gravarHandoff({ limite: Number(limite) * 1000 })} className="h-8 w-32 text-xs" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
