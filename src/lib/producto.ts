export const GENEROS = [
  { valor: 'hombre', nombre: 'Hombre' },
  { valor: 'mujer', nombre: 'Mujer' },
  { valor: 'nino', nombre: 'Niño' },
  { valor: 'nina', nombre: 'Niña' },
  { valor: 'unisex', nombre: 'Unisex' },
] as const

export type Genero = (typeof GENEROS)[number]['valor']

/** Listas rápidas de talles (SRS 3.4.3.2.3, ampliadas). Cualquier otro rango se escribe a mano: "28 al 50". */
export const TALLES_RAPIDOS = [
  { nombre: 'XS a XXXL', talles: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] },
  { nombre: '34 a 46', talles: ['34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'] },
  { nombre: '2 a 16', talles: ['2', '4', '6', '8', '10', '12', '14', '16'] },
  { nombre: 'Único', talles: ['Único'] },
]

export type TalleForm = { talle: string; sin_stock: boolean }

export const MAX_FOTOS = 5

/**
 * path: ruta del detalle si la foto ya está subida. vista: URL para la miniatura.
 * nueva: la foto elegida y procesada en el navegador, que se sube al guardar.
 * destacada: va a la portada del catálogo.
 */
export type FotoForm = {
  key: string
  path?: string
  vista: string
  destacada?: boolean
  nueva?: { original: File; detalle: Blob; grilla: Blob; mejorar: boolean; recorte: number | null }
}

/** key: identificador estable para React; id: el de la base, si el color ya existe. */
export type ColorForm = { key: string; id?: string; nombre: string; talles: TalleForm[]; fotos: FotoForm[] }
export type ProductoForm = {
  nombre: string
  descripcion: string
  precio: string // solo dígitos
  categoria_id: string
  genero: Genero | ''
  colores: ColorForm[]
}

export const formatoPrecio = (pesos: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(pesos)

/** Suma talles sin repetir (compara sin mayúsculas). */
export function sumarTalles(actuales: TalleForm[], nuevos: string[]) {
  const usados = new Set(actuales.map((t) => t.talle.toLowerCase()))
  const extra = nuevos
    .map((t) => t.trim())
    .filter((t) => t && !usados.has(t.toLowerCase()) && usados.add(t.toLowerCase()))
  return [...actuales, ...extra.map((talle) => ({ talle, sin_stock: false }))]
}

const LETRAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

/**
 * Expande rangos "desde-hasta" (también "32 a 38" o "32 al 38"): los de la IA, que cuenta mal
 * ("32-38" le daba 32 a 35), y los que escribe el vendedor en «Otro talle».
 * Números: de a uno ("32-38" = 32, 33 … 38). Letras: XXS a XXXL. Lo que no es rango queda igual.
 */
export function expandirTalles(talles: string[]) {
  return talles.flatMap((t) => {
    const [desde, hasta] = t.trim().toUpperCase().split(/\s*-\s*|\s+AL?\s+/)
    if (hasta === undefined) return [t]
    if (/^\d+$/.test(desde) && /^\d+$/.test(hasta) && +desde <= +hasta && +hasta - +desde <= 40)
      return Array.from({ length: +hasta - +desde + 1 }, (_, i) => String(+desde + i))
    const [a, b] = [LETRAS.indexOf(desde), LETRAS.indexOf(hasta)]
    return a >= 0 && a <= b ? LETRAS.slice(a, b + 1) : [t]
  })
}

const textoIA =(v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const listaIA = (v: unknown, max: number) => (Array.isArray(v) ? v.map((x) => textoIA(x, max)).filter(Boolean) : [])

/**
 * Vuelca la respuesta de la IA en el formulario (SRS 3.4.4.2). No confía en su forma: recorta largos,
 * ignora categoría o género que no existan y no pisa con vacíos. Los colores con nombre o fotos se
 * quedan (y reciben talles si no tenían); los colores vacíos se reemplazan por los de la IA.
 */
export function aplicarIA(p: ProductoForm, r: Record<string, unknown>, categorias: { id: string; nombre: string }[]): ProductoForm {
  const categoria = textoIA(r.categoria, 40).toLowerCase()
  const talles = sumarTalles([], expandirTalles(listaIA(r.talles, 10))).slice(0, 30)
  const conDatos = p.colores.filter((c) => c.nombre.trim() || c.fotos.length)
  const usados = new Set(conDatos.map((c) => c.nombre.trim().toLowerCase()))
  const nuevos = listaIA(r.colores, 30)
    .filter((n) => !usados.has(n.toLowerCase()) && usados.add(n.toLowerCase()))
    .slice(0, 10)
  const colores = [
    ...conDatos.map((c) => (c.talles.length ? c : { ...c, talles: talles.map((t) => ({ ...t })) })),
    ...nuevos.map((nombre) => ({ key: crypto.randomUUID(), nombre, talles: talles.map((t) => ({ ...t })), fotos: [] })),
  ]
  return {
    ...p,
    nombre: textoIA(r.nombre, 80) || p.nombre,
    descripcion: textoIA(r.descripcion, 300) || p.descripcion,
    categoria_id: categorias.find((c) => c.nombre.toLowerCase() === categoria)?.id ?? p.categoria_id,
    genero: GENEROS.find((g) => g.valor === r.genero)?.valor ?? p.genero,
    colores: colores.length ? colores : p.colores,
  }
}

/**
 * Las reglas del SRS 3.4.3 y de la base. Claves: nombre, descripcion, precio, categoria, genero,
 * colores, y por color `${key}.nombre` / `${key}.fotos` / `${key}.talles`. Vacío = válido.
 */
export function validarProducto(p: ProductoForm) {
  const e: Record<string, string> = {}
  const nombre = p.nombre.trim()
  if (!nombre) e.nombre = 'Escribí el nombre del producto.'
  else if (nombre.length > 80) e.nombre = 'Hasta 80 caracteres.'
  if (p.descripcion.trim().length > 300) e.descripcion = 'Hasta 300 caracteres.'
  if (!/^[1-9]\d{0,8}$/.test(p.precio)) e.precio = 'Poné un precio en pesos, sin centavos.'
  if (!p.categoria_id) e.categoria = 'Elegí una categoría.'
  if (!p.genero) e.genero = 'Elegí para quién es.'
  if (!p.colores.length) e.colores = 'Agregá al menos un color.'

  const colores = new Set<string>()
  for (const c of p.colores) {
    const n = c.nombre.trim()
    if (!n) e[`${c.key}.nombre`] = 'Escribí el nombre del color.'
    else if (n.length > 30) e[`${c.key}.nombre`] = 'Hasta 30 caracteres.'
    else if (colores.has(n.toLowerCase())) e[`${c.key}.nombre`] = 'Ese color ya está cargado.'
    colores.add(n.toLowerCase())

    if (!c.fotos.length) e[`${c.key}.fotos`] = 'Agregá al menos una foto.'
    else if (c.fotos.length > MAX_FOTOS) e[`${c.key}.fotos`] = `Hasta ${MAX_FOTOS} fotos por color.`

    if (!c.talles.length) e[`${c.key}.talles`] = 'Agregá al menos un talle.'
    else if (c.talles.some((t) => t.talle.length > 10)) e[`${c.key}.talles`] = 'Cada talle tiene hasta 10 caracteres.'
  }
  return e
}
