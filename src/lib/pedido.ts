// Carrito y mensaje de pedido por WhatsApp (SRS 3.4.7 y 3.4.8). Sin dependencias, para poder testearlo con node.

/** Lo que se guarda en el navegador. El resto (nombre, precio, stock) sale del catálogo al mostrarlo. */
export type ItemCarrito = { producto: string; color: string; talle: string; cantidad: number }

/** Un ítem listo para el mensaje. consulta = el talle está sin stock: va sin precio. */
export type Linea = { categoria: string; nombre: string; color: string; talle: string; cantidad: number; precio: number; consulta: boolean }

export const MAX_URL = 2000
export const MAX_CANTIDAD = 99

const clave = (slug: string) => `mostra:carrito:${slug}`
export const mismoItem = (a: ItemCarrito, b: ItemCarrito) => a.producto === b.producto && a.color === b.color && a.talle === b.talle

export function leerCarrito(slug: string): ItemCarrito[] {
  try {
    const items = JSON.parse(localStorage.getItem(clave(slug)) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

export function guardarCarrito(slug: string, items: ItemCarrito[]) {
  if (items.length) localStorage.setItem(clave(slug), JSON.stringify(items))
  else localStorage.removeItem(clave(slug))
}

/** Suma el ítem, o su cantidad si ya está (hasta MAX_CANTIDAD). */
export function agregarItem(items: ItemCarrito[], nuevo: ItemCarrito) {
  const actual = items.find((i) => mismoItem(i, nuevo))
  if (!actual) return [...items, nuevo]
  return items.map((i) => (i === actual ? { ...i, cantidad: Math.min(MAX_CANTIDAD, i.cantidad + nuevo.cantidad) } : i))
}

export const pesos = (n: number) => '$' + new Intl.NumberFormat('es-AR').format(n)

export const total = (lineas: Linea[]) => lineas.reduce((s, l) => s + (l.consulta ? 0 : l.precio * l.cantidad), 0)

function texto(tienda: string, lineas: Linea[], compacto: boolean, resumidos: number, suma: number) {
  const fila = (l: Linea) =>
    compacto
      ? `${l.nombre} ${l.talle} ${l.color} x${l.cantidad}${l.consulta ? '' : ' ' + pesos(l.precio * l.cantidad)}`
      : `- ${l.nombre} (${l.talle}, ${l.color}) x${l.cantidad}${l.consulta ? '' : ' - ' + pesos(l.precio * l.cantidad)}`
  const pedido = lineas.filter((l) => !l.consulta)
  const consultas = lineas.filter((l) => l.consulta)

  const partes = [compacto ? `Pedido para ${tienda}` : `¡Hola, ${tienda}! Quiero hacer este pedido:`]
  if (suma > 0) {
    partes.push('', '*Pedido*')
    let categoria = ''
    for (const l of pedido) {
      if (l.categoria !== categoria) partes.push(`*${(categoria = l.categoria)}*`)
      partes.push(fila(l))
    }
  }
  if (resumidos && pedido.length === lineas.length) partes.push(`Y ${resumidos} más que te paso aparte.`)
  if (suma > 0) partes.push(`*Total: ${pesos(suma)}*`)
  if (consultas.length) {
    partes.push('', '*Consultas*')
    if (!compacto) partes.push('Estos talles figuran sin stock: ¿los podés conseguir?')
    partes.push(...consultas.map(fila))
  }
  if (resumidos && pedido.length < lineas.length) partes.push(`Y ${resumidos} más que te paso aparte.`)
  return partes.join('\n')
}

/**
 * Arma el enlace wa.me con el pedido (SRS 3.4.8). `lineas` ya ordenadas por categoría.
 * Si el enlace pasa de `max` caracteres usa el formato compacto, y si aún no alcanza deja afuera
 * los últimos ítems (las consultas primero) y lo avisa en el mensaje. `resumidos`: cuántos quedaron
 * afuera, para avisarle al comprador. El total incluye siempre todo el pedido.
 */
export function armarPedido(whatsapp: string, tienda: string, lineas: Linea[], max = MAX_URL) {
  const orden = [...lineas.filter((l) => !l.consulta), ...lineas.filter((l) => l.consulta)]
  const suma = total(orden)
  const url = (t: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(t)}`

  const normal = url(texto(tienda, orden, false, 0, suma))
  if (normal.length <= max) return { url: normal, compacto: false, resumidos: 0 }
  for (let n = orden.length; n >= 1; n--) {
    const u = url(texto(tienda, orden.slice(0, n), true, orden.length - n, suma))
    if (u.length <= max || n === 1) return { url: u, compacto: true, resumidos: orden.length - n }
  }
  return { url: normal, compacto: false, resumidos: 0 } // carrito vacío
}
