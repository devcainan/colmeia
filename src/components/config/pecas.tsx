import { useState, type ReactNode } from 'react'
import { Check, CircleCheck, Copy, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { copiarTexto } from '@/lib/area'
import { t } from '@/lib/idioma'
import { cn } from '@/lib/utils'

export type Recado = { texto: string; erro?: boolean } | null
export type Config = { regras: string; padrao: string; enderecos: string[]; contas: boolean; dono: boolean; versao: { commit: string; data: string; titulo: string } | null }

export function Secao({ id, Icone, titulo, descricao, acao, children }: { id: string; Icone: LucideIcon; titulo: string; descricao: ReactNode; acao?: ReactNode; children: ReactNode }) {
  return (
    <Card id={id} className="gap-5">
      <CardHeader className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icone className="size-4.5" /></span>
        <div className="grid min-w-0 flex-1 gap-1">
          <CardTitle>{titulo}</CardTitle>
          <CardDescription>{descricao}</CardDescription>
        </div>
        {acao}
      </CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  )
}

export function Copiar({ texto, rotulo = t('Copiar') }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <Button size="sm" variant="outline" className="shrink-0" onClick={() => { if (copiarTexto(texto)) { setOk(true); setTimeout(() => setOk(false), 1500) } }}>
      {ok ? <Check style={{ color: 'var(--ok)' }} /> : <Copy />}{ok ? t('Copiado') : rotulo}
    </Button>
  )
}

export const Aviso = ({ recado }: { recado: Recado }) => (recado
  ? <p className={cn('text-xs', recado.erro && 'text-destructive')} style={recado.erro ? undefined : { color: 'var(--ok)' }}>{recado.texto}</p>
  : null)

// ---------- controles pequenos das abas ----------

export function Chave({ ligado, aoMudar, rotulo }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => aoMudar(!ligado)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', ligado ? 'bg-[var(--ok)]' : 'bg-muted-foreground/30')}>
      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', ligado ? 'left-[18px]' : 'left-0.5')} />
    </button>
  )
}

export function Opcoes<T extends string | number>({ valor, aoMudar, opcoes, rotulo }: { valor: T; aoMudar: (v: T) => void; opcoes: readonly (readonly [T, string, LucideIcon?])[]; rotulo: string }) {
  return (
    <div className="flex max-w-full flex-wrap rounded-lg bg-muted p-[3px] text-sm" role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, r, Icone]) => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => aoMudar(v)}
          className={cn('flex h-7 items-center gap-1.5 rounded-md px-3 font-medium whitespace-nowrap transition-colors', valor === v ? 'bg-background shadow-sm dark:bg-input/40' : 'text-muted-foreground hover:text-foreground')}>
          {Icone && <Icone className="size-3.5" />}{r}
        </button>
      ))}
    </div>
  )
}

export function Linha({ rotulo, dica, children }: { rotulo: ReactNode; dica?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="grid min-w-0 flex-1 basis-56 gap-0.5">
        <span className="text-sm font-medium">{rotulo}</span>
        {dica && <span className="text-xs text-muted-foreground">{dica}</span>}
      </div>
      {children}
    </div>
  )
}

export function Escolher({ valor, aoMudar, opcoes, rotulo, className }: { valor: string; aoMudar: (v: string) => void; opcoes: [string, string][]; rotulo: string; className?: string }) {
  return (
    <Select value={valor} onValueChange={aoMudar}>
      <SelectTrigger size="sm" className={cn('h-8 min-w-0', className)} aria-label={rotulo}><SelectValue /></SelectTrigger>
      <SelectContent>{opcoes.map(([v, r]) => <SelectItem key={v} value={v}>{r}</SelectItem>)}</SelectContent>
    </Select>
  )
}

export const Marcar = ({ ligado, aoMudar, children }: { ligado: boolean; aoMudar: (v: boolean) => void; children: ReactNode }) => (
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} className="size-4 accent-[var(--ok)]" />{children}</label>
)

export const Achado = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap" style={{ color: ok ? 'var(--ok)' : 'var(--espera)' }}>
    {ok ? <CircleCheck className="size-3.5" /> : <TriangleAlert className="size-3.5" />}{children}
  </span>
)

export const Nota = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-foreground">{children}</p>
