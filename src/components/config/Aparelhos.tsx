import { Smartphone, TriangleAlert } from 'lucide-react'
import { chaveDoPainel } from '@/lib/dados'
import { t } from '@/lib/idioma'
import { Copiar, Secao } from './pecas'

const TAILSCALE = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
const LOCAL = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/

export function Aparelhos({ enderecos, contas, dominio }: { enderecos: string[] | null; contas: boolean; dominio: string }) {
  const porta = location.port || (location.protocol === 'https:' ? '443' : '80')
  const chave = chaveDoPainel()
  // com login, a chave só abre neste PC: de fora o endereço vai sem ela
  const final = (ip: string, texto: string) => (chave && (ip === 'localhost' || !contas) ? `/?chave=${texto}` : '/')
  const linhas = [
    { ip: 'localhost', rotulo: t('Este PC'), dica: t('Só aqui. Por este endereço o login de sistemas abertos em páginas do canvas vale lá dentro.') },
    ...(enderecos ?? []).map((ip) => TAILSCALE.test(ip)
      ? { ip, rotulo: 'Tailscale', dica: t('Abre de qualquer lugar, nos aparelhos com o Tailscale ligado.') }
      : LOCAL.test(ip) ? { ip, rotulo: t('Rede local'), dica: t('Abre nos aparelhos da mesma rede (o Wi-Fi ou o cabo da empresa).') }
        : { ip, rotulo: t('Outra rede'), dica: t('Endereço de outra placa de rede deste PC.') }),
  ]
  return (
    <Secao id="aparelhos" Icone={Smartphone} titulo={t('Outros aparelhos')}
      descricao={contas ? t('Endereços para abrir esta Colmeia em outro PC ou no celular. Cada pessoa entra com o login dela.') : t('Endereços para abrir esta Colmeia em outro PC ou no celular. Cada um já leva a chave.')}>
      {!enderecos ? <p className="text-sm text-muted-foreground">{t('Lendo os endereços…')}</p> : (
        <div className="grid gap-2">
          {dominio && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
              <div className="grid min-w-48 flex-1 gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium">{t('Domínio')}<code className="font-mono text-xs font-normal break-all text-muted-foreground">https://{dominio}</code></span>
                <span className="text-xs text-muted-foreground">{t('Abre de qualquer lugar, com login. Confira em Servidor e domínio se já está no ar.')}</span>
              </div>
              <Copiar texto={`https://${dominio}`} rotulo={t('Copiar endereço')} />
            </div>
          )}
          {linhas.map(({ ip, rotulo, dica }) => (
            <div key={ip} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
              <div className="grid min-w-48 flex-1 gap-0.5">
                <span className="flex items-center gap-2 text-sm font-medium">{rotulo}<code className="font-mono text-xs font-normal text-muted-foreground">http://{ip}:{porta}{final(ip, '••••••')}</code></span>
                <span className="text-xs text-muted-foreground">{dica}</span>
              </div>
              <Copiar texto={`http://${ip}:${porta}${final(ip, chave)}`} rotulo={t('Copiar endereço')} />
            </div>
          ))}
        </div>
      )}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <TriangleAlert className="mt-px size-3.5 shrink-0" style={{ color: 'var(--espera)' }} />
        {contas ? t('Quem entra usa os terminais deste PC. Os endereços da rede não têm cadeado: em redes que não são suas, use o domínio ou o Tailscale.') : t('Quem tem o endereço com a chave abre e usa os terminais deste PC. Mande só para aparelhos seus.')}
      </p>
    </Secao>
  )
}
