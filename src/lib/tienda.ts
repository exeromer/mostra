export type Tienda = {
  id: string
  owner_id: string
  slug: string
  nombre: string
  whatsapp: string
  logo_path: string | null
  instagram: string | null
  tiktok: string | null
  facebook: string | null
  direccion: string | null
}

/** Redes opcionales de la tienda: se guarda el usuario y el link se arma con `url`. Mismos patrones que la base. */
export const REDES = {
  instagram: { nombre: 'Instagram', url: 'https://instagram.com/', patron: /^[A-Za-z0-9._]{1,30}$/ },
  tiktok: { nombre: 'TikTok', url: 'https://tiktok.com/@', patron: /^[A-Za-z0-9._]{2,24}$/ },
  facebook: { nombre: 'Facebook', url: 'https://facebook.com/', patron: /^[A-Za-z0-9.-]{1,80}$/ },
} as const
export type Red = keyof typeof REDES

/** Lo que pega el vendedor ("@pituca", "https://www.instagram.com/pituca/?hl=es") → "pituca". */
export function aUsuario(texto: string) {
  const limpio = texto.trim().replace(/[?#].*$/, '').replace(/\/+$/, '')
  return limpio.slice(limpio.lastIndexOf('/') + 1).replace(/^@/, '')
}

export const linkMapa = (direccion: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`

const RESERVADAS = ['admin', 'login', 'panel', 'api', 'assets', 'privacidad', 'terminos']

/** "Ropa de Ñandú" → "ropa-de-nandu" */
export function aSlug(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '')
}

/** Las mismas reglas que el check de la base; null si es válido. */
export function errorSlug(slug: string) {
  if (slug.length < 3 || slug.length > 40) return 'El link tiene que tener entre 3 y 40 caracteres.'
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return 'Usá solo minúsculas, números y guiones entre palabras.'
  if (RESERVADAS.includes(slug)) return 'Ese link está reservado.'
  return null
}

/**
 * Lo que escribe el vendedor ("011 2345-6789", "+54 9 11 2345 6789") → "5491123456789".
 * null si no quedan 10 dígitos (código de área sin 0 + número sin 15).
 */
export function aWhatsapp(texto: string) {
  let d = texto.replace(/\D/g, '')
  if (d.startsWith('549')) d = d.slice(3)
  else if (d.startsWith('54')) d = d.slice(2)
  d = d.replace(/^0/, '')
  return d.length === 10 ? '549' + d : null
}
