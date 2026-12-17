/** Largura e altura de um PNG ou JPEG, lidas do cabeçalho. Outro formato ou arquivo quebrado: null. */
export function medidaDaImagem(b) {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null
  for (let i = 2; i + 9 <= b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
    const m = b[i + 1]
    // C0 a CF guardam a medida, menos estes três, que são tabelas
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }
  }
  return null
}

/** Caixa da imagem que um agente mostra: largura fixa (elas nascem em fila, lado a lado) e a altura da proporção dela. */
export function caixaDaImagem(b) {
  const m = medidaDaImagem(b)
  return { w: 360, h: m?.w && m.h ? Math.min(Math.max(Math.round((360 * m.h) / m.w), 30), 720) : 360 }
}
