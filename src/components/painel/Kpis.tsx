import { motion } from 'motion/react'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { fmtInteiro, fmtPlano, fmtReais, fmtTokens, nomeLimite } from '@/lib/formato'
import { local, t } from '@/lib/idioma'
import type { Retrato } from '@/lib/tipos'
import { Numero, TagPlano } from './comum'

interface Item {
  rotulo: string
  valor: number
  formatar: (n: number) => string
  detalhe: string
  vivo?: boolean
  tag?: string | null
  dica?: React.ReactNode
}

const hora = (quando: number | null) => (quando ? new Date(quando).toLocaleString(local(), { weekday: new Date(quando).toDateString() === new Date().toDateString() ? undefined : 'short', hour: '2-digit', minute: '2-digit' }) : '')

/** Os mesmos números do /usage do Claude Code: sessão de 5 h e semana. */
function planoClaude(dados: Retrato): Item {
  const p = dados.planoClaude
  const sessao = p?.limites.find((l) => l.nome.startsWith('Sessão'))
  const semana = p?.limites.find((l) => l.nome === 'Semana, todos os modelos')
  return {
    rotulo: t('Plano do Claude'), tag: p?.tipo, valor: sessao?.pct ?? 0, formatar: (n) => (p?.limites.length ? `${Math.round(n)}%` : '-'),
    detalhe: !p ? t('lendo o /usage…') : p.erro && !p.limites.length ? p.erro
      : `${sessao?.renova ? t('sessão até {hora}', { hora: hora(sessao.renova) }) : t('sessão')}${semana ? ` · ${t('semana {pct}%', { pct: semana.pct })}` : ''}`,
    dica: p?.limites.length ? (
      <>
        {t('Os mesmos limites do /usage do Claude Code, lidos a cada {n} min.', { n: dados.ajustes?.custo.intervalo ?? 3 })}
        {p.limites.map((l) => <span key={l.nome} className="block">{nomeLimite(l.nome)}: {l.pct}%{l.renova ? `, ${t('renova {data}', { data: hora(l.renova) })}` : ''}</span>)}
      </>
    ) : undefined,
  }
}

export function Kpis({ dados }: { dados: Retrato }) {
  const r = dados.resumo
  const plano = dados.plano?.valorMensalReais || 0
  const lim = dados.limitesCodex
  // quantas vezes o uso em valor de API cabe no que se paga pelo plano no mesmo período
  const usoReais = dados.cotacao ? r.custoTotal * dados.cotacao.valor : 0
  const rende = plano && usoReais ? Math.round(usoReais / ((plano * dados.dias) / 30)) : 0

  const itens: Item[] = [
    { rotulo: t('Sessões abertas'), valor: r.abertas, formatar: fmtInteiro, detalhe: t('{n} em {dias} dias', { n: r.sessoesPeriodo, dias: dados.dias }) },
    { rotulo: t('Trabalhando agora'), valor: r.trabalhando, formatar: fmtInteiro, detalhe: r.subagentesAtivos ? t('{n} subagente(s)', { n: r.subagentesAtivos }) : t('com subagentes'), vivo: r.trabalhando > 0 },
    { rotulo: t('Uso hoje'), valor: r.custoHoje, formatar: fmtReais, detalhe: t('{n} tokens', { n: fmtTokens(r.tokensHoje) }) },
    { rotulo: t('Uso em {dias} dias', { dias: dados.dias }), valor: r.custoTotal, formatar: fmtReais, detalhe: rende ? t('plano rende {n}×', { n: rende }) : t('{n} tokens', { n: fmtTokens(r.tokensTotal) }) },
    {
      rotulo: t('Custo real'), valor: plano, formatar: fmtPlano,
      detalhe: `${t('{valor} por dia', { valor: fmtPlano(plano / 30) })}${lim ? ` · ${t('Codex {pct}% do limite', { pct: fmtInteiro(lim.usado) })}` : ''}`,
      dica: (
        <>
          {t('Custo real é o plano pago por mês. "Uso" é o consumo da IA convertido pelo preço público da API, para comparar sessões, modelos e dias.')}
          {dados.cotacao && <><br />{t('Dólar R$ {valor} ({fonte}).', { valor: dados.cotacao.valor.toLocaleString(local(), { minimumFractionDigits: 2 }), fonte: dados.cotacao.fonte })}</>}
        </>
      ),
    },
    planoClaude(dados),
  ]

  return (
    <Card className="grid grid-cols-2 gap-0 p-0 md:grid-cols-3 xl:grid-cols-6">
      {itens.map((it, i) => {
        const corpo = (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.4 }}
            className={cn('grid gap-1 px-5 py-4', i > 0 && 'border-l border-border/60', it.dica && 'cursor-help')}
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {it.vivo && <span className="ponto-vivo size-1.5 rounded-full" style={{ color: 'var(--ok)', background: 'var(--ok)' }} />}
              {it.rotulo}
              <TagPlano tipo={it.tag} />
            </span>
            <Numero valor={it.valor} formatar={it.formatar} className="font-mono text-2xl font-medium tracking-tight" />
            <span className="truncate text-[11px] text-muted-foreground">{it.detalhe}</span>
          </motion.div>
        )
        return it.dica ? (
          <Tooltip key={it.rotulo}>
            <TooltipTrigger asChild>{corpo}</TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs leading-relaxed">{it.dica}</TooltipContent>
          </Tooltip>
        ) : <div key={it.rotulo}>{corpo}</div>
      })}
    </Card>
  )
}
