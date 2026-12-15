// Configurações > Servidor e domínio: confere se o DNS do domínio aponta para cá e se o HTTPS chega nesta Colmeia.
import os from 'node:os'
import crypto from 'node:crypto'
import { Resolver } from 'node:dns/promises'

const PRIVADO = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/

/** O endereço com que a internet vê este servidor: o da placa de rede (VPS) ou, atrás de um roteador, perguntando ao 1.1.1.1. */
async function ipPublico() {
  const daPlaca = Object.values(os.networkInterfaces()).flat().find((i) => i?.family === 'IPv4' && !i.internal && !PRIVADO.test(i.address))
  if (daPlaca) return { ip: daPlaca.address, direto: true }
  try {
    const r = await fetch('https://1.1.1.1/cdn-cgi/trace', { signal: AbortSignal.timeout(6000) })
    return { ip: /^ip=([\d.]+)$/m.exec(await r.text())?.[1] ?? null, direto: false }
  } catch { return { ip: null, direto: false } }
}

/** A zona (o domínio registrado) e quem cuida do DNS dela: é lá que o registro é criado. */
async function zonaDe(dns, dominio) {
  const partes = dominio.split('.')
  for (let i = 0; i < partes.length - 1; i++) {
    const zona = partes.slice(i).join('.')
    try { return { zona, servidores: (await dns.resolveNs(zona)).sort() } } catch { /* sobe um nível */ }
  }
  return { zona: null, servidores: [] }
}

const sinais = new Map() // sinal sorteado -> chegou?
/** Pedido a /api/sinal/<sorteado>: se ele foi mandado por esta Colmeia, o domínio chega nela. */
export function receberSinal(s) {
  if (!sinais.has(s)) return false
  sinais.set(s, true)
  return true
}

async function httpsChega(dominio) {
  const s = crypto.randomBytes(16).toString('hex')
  sinais.set(s, false)
  try {
    const r = await fetch(`https://${dominio}/api/sinal/${s}`, { redirect: 'manual', signal: AbortSignal.timeout(10e3) })
    await r.body?.cancel()
    return sinais.get(s) ? { https: 'certo' } : { https: 'outro', detalhe: `HTTP ${r.status}` }
  } catch (e) {
    return { https: 'nada', detalhe: e.cause?.code || e.cause?.message || e.message }
  } finally { sinais.delete(s) }
}

export async function conferirDominio(dominio) {
  // direto no 1.1.1.1 e no 8.8.8.8: o DNS da máquina pode guardar a resposta antiga por horas
  const dns = new Resolver({ timeout: 4000, tries: 2 })
  dns.setServers(['1.1.1.1', '8.8.8.8'])
  const [publico, ips, zona, https] = await Promise.all([ipPublico(), dns.resolve4(dominio).catch(() => []), zonaDe(dns, dominio), httpsChega(dominio)])
  return {
    ip: publico.ip, direto: publico.direto, ips, ...zona, ...https,
    nome: zona.zona && dominio !== zona.zona ? dominio.slice(0, -zona.zona.length - 1) : '@',
    dns: !ips.length ? 'nada' : ips.includes(publico.ip) ? 'certo' : 'outro',
  }
}
