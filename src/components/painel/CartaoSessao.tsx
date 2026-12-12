import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { statusDaTarefa, tarefa } from '@/lib/formato'
import type { ItemChecklist } from '@/lib/tipos'

// fixa: sem animação de posição (no canvas o nó se move e a animação deixava a barra "solta" por cima)
export function ProgressoChecklist({ itens, className, fixa }: { itens: ItemChecklist[]; className?: string; fixa?: boolean }) {
  if (!itens.length) return null
  const ordenados = [...itens].sort((a, b) => tarefa(statusDaTarefa(b)).ordem - tarefa(statusDaTarefa(a)).ordem)
  return (
    <div className={cn('flex h-1.5 gap-[2px]', className)}>
      {ordenados.map((x) => (
        <motion.div
          key={x.id}
          layout={!fixa}
          className={cn('flex-1 rounded-full', ['in_progress', 'validar'].includes(statusDaTarefa(x)) && 'animate-pulse')}
          style={{ background: tarefa(statusDaTarefa(x)).cor, opacity: statusDaTarefa(x) === 'pending' ? 0.35 : 1 }}
        />
      ))}
    </div>
  )
}
