import { useEffect, useRef, useState, type ReactNode } from 'react'
import { rutaGrilla } from '../lib/imagen'
import {
  MAX_CANTIDAD,
  agregarItem,
  armarPedido,
  guardarCarrito,
  leerCarrito,
  mismoItem,
  pesos,
  total,
  type ItemCarrito,
  type Linea,
} from '../lib/pedido'
import { GENEROS, type Genero } from '../lib/producto'
import { Enlace, ir } from '../lib/ruta'
import { supabase } from '../lib/supabase'
import { REDES, linkMapa, type Red, type Tienda as FilaTienda } from '../lib/tienda'
import { BotonIcono, ConfirmarBorrado } from '../panel/BotonIcono'

type Talle = { talle: string; sin_stock: boolean; orden: number }
type Foto = { path: string; orden: number; destacada: boolean }
type Color = { id: string; nombre: string; orden: number; color_foto: Foto[]; color_talle: Talle[] }
type Producto = {
  id: string
  nombre: string
  descripcion: string | null
  precio: number
  genero: Genero
  categoria_id: string
  categoria: string
  colores: Color[]
}
type Tienda = Omit<FilaTienda, 'owner_id' | 'slug'>
type Datos = { tienda: Tienda; categorias: { id: string; nombre: string }[]; productos: Producto[] }

const url = (path: string) => supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl
const porOrden = (a: { orden: number }, b: { orden: number }) => a.orden - b.orden
const sinStock = (p: Producto) => p.colores.every((c) => c.color_talle.every((t) => t.sin_stock))
const MAX_PORTADA = 2 // portada partida en dos, como en DESIGN.md

/**
 * Catálogo público de una tienda (SRS 3.4.6 a 3.4.8): /<slug>, /<slug>/<producto> y /<slug>/carrito.
 * El detalle y el carrito se abren encima de la grilla, así no se pierde dónde estaba el comprador.
 */
export default function Catalogo({ slug, sub }: { slug: string; sub: string | null }) {
  const base = `/${slug}`
  const [datos, setDatos] = useState<Datos | null>() // undefined = cargando, null = no existe
  const [error, setError] = useState('')
  const [categoria, setCategoria] = useState('')
  const [genero, setGenero] = useState('')
  const [carrito, setCarrito] = useState(() => leerCarrito(slug))
  // Si el detalle o el carrito se abrieron desde la grilla, cerrar es volver atrás (como el botón del celular).
  const desdeGrilla = useRef(false)

  useEffect(() => guardarCarrito(slug, carrito), [slug, carrito])

  useEffect(() => {
    supabase
      .from('tienda')
      .select(
        'id, nombre, whatsapp, logo_path, instagram, tiktok, facebook, direccion, categoria(id, nombre, orden, producto(id, nombre, descripcion, precio, genero, created_at, producto_color(id, nombre, orden, color_foto(path, orden, destacada), color_talle(talle, sin_stock, orden))))',
      )
      .eq('slug', slug)
      // RLS ya oculta los productos no visibles, salvo al dueño con la sesión iniciada: él también tiene que ver el catálogo público.
      .eq('categoria.producto.visible', true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return setError('No pudimos cargar el catálogo. Revisá la conexión y recargá la página.')
        if (!data) return setDatos(null)
        type Fila = { id: string; nombre: string; orden: number; producto: (Omit<Producto, 'categoria_id' | 'categoria' | 'colores'> & { created_at: string; producto_color: Color[] })[] }
        const { categoria, ...tienda } = data
        const categorias = (categoria as Fila[]).sort(porOrden)
        const productos = categorias.flatMap((c) =>
          c.producto
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map(({ producto_color, ...p }) => ({
              ...p,
              categoria_id: c.id,
              categoria: c.nombre,
              colores: producto_color.sort(porOrden).map((col) => ({
                ...col,
                color_foto: col.color_foto.sort(porOrden),
                color_talle: col.color_talle.sort(porOrden),
              })),
            }))
            .filter((p) => p.colores.length),
        )
        document.title = tienda.nombre
        setDatos({
          tienda: tienda as Tienda,
          // Solo las categorías con productos visibles (3.4.2.3).
          categorias: categorias.filter((c) => productos.some((p) => p.categoria_id === c.id)),
          productos,
        })
      })
  }, [slug])

  function cerrar() {
    if (desdeGrilla.current) history.back()
    else ir(base, { reemplazar: true })
    desdeGrilla.current = false
  }
  const abrir = { arriba: false, onClick: () => (desdeGrilla.current = true) }

  if (error || datos === null) {
    return (
      <main className="p-4">
        <p role="alert" className="text-sm">
          {error || 'No encontramos esta tienda. Revisá el link.'}
        </p>
      </main>
    )
  }
  if (!datos) {
    return (
      <div aria-label="Cargando" className="animate-pulse pt-14">
        <div className="h-[70dvh] bg-bone" />
      </div>
    )
  }

  const { tienda, categorias, productos } = datos
  const generos = GENEROS.filter((g) => productos.some((p) => p.genero === g.valor))
  const lista = productos.filter((p) => (!categoria || p.categoria_id === categoria) && (!genero || p.genero === genero))
  const enCarrito = carrito.reduce((s, i) => s + i.cantidad, 0)
  const producto = sub && sub !== 'carrito' ? productos.find((p) => p.id === sub) : undefined
  // Las destacadas primero; si son menos de dos, se completa con la foto principal de otros productos.
  const destacadas = productos.flatMap((p) => p.colores.flatMap((c) => c.color_foto.filter((f) => f.destacada).map((f) => ({ path: f.path, producto: p }))))
  const principales = productos.flatMap((p) => (p.colores[0].color_foto[0] ? [{ path: p.colores[0].color_foto[0].path, producto: p }] : []))
  const portada = [...destacadas, ...principales.filter((x) => !destacadas.some((d) => d.producto === x.producto))].slice(0, MAX_PORTADA)

  return (
    // --cabecera: alto fijo del encabezado, para que la portada ocupe justo el resto de la pantalla.
    <div className="flex min-h-dvh flex-col [--cabecera:60px] md:[--cabecera:76px]">
      <header className="sticky top-0 z-10 flex h-(--cabecera) items-center justify-between gap-3 bg-paper px-4 md:px-8">
        <Enlace href={base} className="flex min-h-11 min-w-0 items-center gap-3">
          {tienda.logo_path && <img src={url(tienda.logo_path)} alt="" className="size-10 shrink-0 object-cover md:size-12" />}
          <span className="etiqueta truncate text-base">{tienda.nombre}</span>
        </Enlace>
        <Enlace href={`${base}/carrito`} {...abrir} className="etiqueta inline-flex min-h-11 shrink-0 items-center text-base hover:text-cobalt">
          Carrito ({enCarrito})
        </Enlace>
      </header>

      {/* Portada partida (DESIGN.md): dos fotos a todo lo alto y el nombre de la tienda encima. */}
      {portada.length ? (
        <section className="relative">
          <div className="grid h-[calc(100svh-var(--cabecera))] grid-cols-2 grid-rows-1">
            {portada.map((d) => (
              <Enlace key={d.path} href={`${base}/${d.producto.id}`} {...abrir} aria-label={d.producto.nombre} className={portada.length === 1 ? 'col-span-2' : ''}>
                <img src={url(d.path)} alt="" fetchPriority="high" className="size-full bg-bone object-cover" />
              </Enlace>
            ))}
          </div>
          {/*
            El nombre arranca en el centro de la portada y queda fijo en la pantalla al bajar (sticky),
            hasta que llega al final de la portada. El h1 mide 0 de alto y el texto se centra sobre esa línea.
            mix-blend-difference lo invierte según la foto, así se lee sobre fotos claras y oscuras.
          */}
          <div className="pointer-events-none absolute inset-0 pb-[0.6em] text-6xl leading-none font-medium tracking-tight md:text-8xl lg:text-[140px]">
            <h1 className="sticky top-[calc(50svh+var(--cabecera)/2)] mt-[calc(50svh-var(--cabecera)/2)] flex h-0 items-center justify-center px-4 text-center break-words text-paper mix-blend-difference">
              {tienda.nombre}
            </h1>
          </div>
        </section>
      ) : (
        <h1 className="px-4 py-20 text-center text-6xl leading-none font-medium tracking-tight break-words md:py-32 md:text-8xl lg:text-[140px]">{tienda.nombre}</h1>
      )}

      <main className="flex-1 pb-16">
        {productos.length === 0 ? (
          <p className="px-4 pt-10 text-sm text-graphite md:px-8">Esta tienda todavía no tiene productos.</p>
        ) : (
          <>
            <div className="flex flex-col gap-2 pt-10 pb-4 md:flex-row md:items-center md:gap-0">
              <h2 className="etiqueta px-4 pb-2 text-base md:mr-auto md:px-8 md:pb-0">Productos ({lista.length})</h2>
              {categorias.length > 1 && (
                <Filtro etiqueta="Categoría" opciones={categorias.map((c) => ({ valor: c.id, nombre: c.nombre }))} valor={categoria} onCambiar={setCategoria} />
              )}
              {generos.length > 1 && <Filtro etiqueta="Para quién" opciones={generos} valor={genero} onCambiar={setGenero} />}
            </div>

            {lista.length === 0 ? (
              <p className="px-4 pt-6 text-sm text-graphite md:px-8">No hay productos con estos filtros.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
                {lista.map((p) => {
                  const foto = p.colores[0].color_foto[0]?.path
                  return (
                    <li key={p.id}>
                      <Enlace href={`${base}/${p.id}`} {...abrir} className="group block">
                        {foto ? (
                          <img src={url(rutaGrilla(foto))} alt="" loading="lazy" className="aspect-[4/5] w-full bg-bone object-cover" />
                        ) : (
                          <span className="block aspect-[4/5] bg-bone" />
                        )}
                        <span className="block px-3 pt-3 text-base group-hover:underline md:text-lg">{p.nombre}</span>
                        <span className="block px-3 pt-1 text-base text-graphite">{sinStock(p) ? 'Sin stock' : pesos(p.precio)}</span>
                      </Enlace>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </main>

      <Pie tienda={tienda} />

      {sub === 'carrito' ? (
        <Carrito tienda={tienda} productos={productos} carrito={carrito} onCambiar={setCarrito} onCerrar={cerrar} />
      ) : (
        sub && (
          <Detalle
            key={sub}
            producto={producto}
            onAgregar={(items) => setCarrito((c) => items.reduce(agregarItem, c))}
            onVerCarrito={() => ir(`${base}/carrito`, { reemplazar: true })}
            onCerrar={cerrar}
          />
        )
      )}
    </div>
  )
}

/** Pie con el contacto de la tienda: WhatsApp, redes y dirección (las que haya cargado el vendedor). */
function Pie({ tienda }: { tienda: Tienda }) {
  const redes = (Object.keys(REDES) as Red[]).filter((r) => tienda[r])
  const enlace = 'enlace inline-flex min-h-11 items-center text-base'
  return (
    <footer className="grid gap-10 border-t border-bone px-4 py-12 md:grid-cols-12 md:px-8 md:py-16">
      <div className="md:col-span-5">
        <p className="text-3xl font-semibold md:text-4xl">{tienda.nombre}</p>
        <p className="mt-3 max-w-sm text-base text-graphite">Elegí tus prendas, armá el carrito y mandá el pedido por WhatsApp. La compra se confirma con un vendedor.</p>
      </div>
      <div className="md:col-span-4">
        <p className="etiqueta mb-2 text-graphite">Contacto</p>
        <ul>
          <li>
            <a href={`https://wa.me/${tienda.whatsapp}`} target="_blank" rel="noopener" className={enlace}>
              WhatsApp
            </a>
          </li>
          {redes.map((r) => (
            <li key={r}>
              <a href={REDES[r].url + tienda[r]} target="_blank" rel="noopener" className={enlace}>
                {REDES[r].nombre} @{tienda[r]}
              </a>
            </li>
          ))}
          {tienda.direccion && (
            <li>
              <a href={linkMapa(tienda.direccion)} target="_blank" rel="noopener" className={enlace}>
                {tienda.direccion}
              </a>
            </li>
          )}
        </ul>
      </div>
      <p className="etiqueta self-end text-graphite md:col-span-3 md:text-right">Catálogo hecho con Mostra</p>
    </footer>
  )
}

/** Fila de chips con desplazamiento horizontal; tocar el elegido lo vuelve a «Todo». */
function Filtro(props: { etiqueta: string; opciones: readonly { valor: string; nombre: string }[]; valor: string; onCambiar: (v: string) => void }) {
  return (
    <div role="group" aria-label={props.etiqueta} className="flex gap-2 overflow-x-auto px-4 md:px-8">
      {[{ valor: '', nombre: 'Todo' }, ...props.opciones].map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={props.valor === o.valor}
          className="chip shrink-0 text-base whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper"
          onClick={() => props.onCambiar(props.valor === o.valor ? '' : o.valor)}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  )
}

/** Panel lateral en PC, pantalla completa en el celular, como el del panel de productos. */
function Hoja(props: { titulo: string; onCerrar: () => void; children: ReactNode; pie?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={props.titulo}
      onCancel={(e) => {
        e.preventDefault()
        props.onCerrar()
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink backdrop:bg-ink/40 md:ml-auto md:max-w-xl"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-bone py-1 pr-2 pl-4 md:pl-8">
          <h2 className="etiqueta text-sm">{props.titulo}</h2>
          <BotonIcono icono="cerrar" etiqueta="Cerrar" onClick={props.onCerrar} />
        </header>
        <div className="flex-1 overflow-y-auto">{props.children}</div>
        {props.pie && <footer className="border-t border-bone px-4 py-3 md:px-8">{props.pie}</footer>}
      </div>
    </dialog>
  )
}

function Cantidad({ valor, nombre, onCambiar }: { valor: number; nombre: string; onCambiar: (n: number) => void }) {
  return (
    <div className="flex shrink-0 items-center border border-ink">
      <button type="button" aria-label={`Restar uno a ${nombre}`} className="size-11 hover:bg-bone disabled:opacity-20" disabled={valor <= 1} onClick={() => onCambiar(valor - 1)}>
        −
      </button>
      <span aria-label={`Cantidad de ${nombre}`} className="w-8 text-center text-base">
        {valor}
      </span>
      <button type="button" aria-label={`Sumar uno a ${nombre}`} className="size-11 hover:bg-bone disabled:opacity-20" disabled={valor >= MAX_CANTIDAD} onClick={() => onCambiar(valor + 1)}>
        +
      </button>
    </div>
  )
}

/**
 * Detalle (3.4.6.4 a 3.4.6.6): fotos del color elegido, y uno o más talles (de uno o más colores),
 * cada uno con su cantidad, que se agregan juntos al carrito.
 */
function Detalle(props: { producto?: Producto; onAgregar: (items: ItemCarrito[]) => void; onVerCarrito: () => void; onCerrar: () => void }) {
  const p = props.producto
  const [colorId, setColorId] = useState(p?.colores[0].id)
  const [seleccion, setSeleccion] = useState<ItemCarrito[]>([])
  const [agregado, setAgregado] = useState(false)

  if (!p) {
    return (
      <Hoja titulo="Producto" onCerrar={props.onCerrar}>
        <p className="px-4 py-6 text-sm md:px-8">Este producto ya no está disponible.</p>
      </Hoja>
    )
  }

  const color = p.colores.find((c) => c.id === colorId) ?? p.colores[0]
  const fotos = color.color_foto
  const talleDe = (i: ItemCarrito) => p.colores.find((c) => c.id === i.color)!.color_talle.find((t) => t.talle === i.talle)!
  const elegido = (talle: string) => seleccion.find((i) => i.color === color.id && i.talle === talle)
  const consultas = seleccion.filter((i) => talleDe(i).sin_stock)
  const unidades = seleccion.reduce((s, i) => s + i.cantidad, 0)

  function alternar(talle: string) {
    const item = elegido(talle)
    setSeleccion((s) => (item ? s.filter((i) => i !== item) : [...s, { producto: p!.id, color: color.id, talle, cantidad: 1 }]))
    setAgregado(false)
  }

  function agregar() {
    props.onAgregar(seleccion)
    setSeleccion([])
    setAgregado(true)
  }

  return (
    <Hoja
      titulo={p.categoria}
      onCerrar={props.onCerrar}
      pie={
        <>
          <p aria-live="polite" className="mb-3 flex min-h-5 items-center justify-between gap-3 text-sm">
            {agregado ? (
              <>
                Agregado al carrito.
                <button type="button" className="enlace etiqueta min-h-11" onClick={props.onVerCarrito}>
                  Ver carrito
                </button>
              </>
            ) : (
              consultas.length > 0 && 'Los talles sin stock van al carrito como consulta, sin precio.'
            )}
          </p>
          <button type="button" className="boton w-full" disabled={!seleccion.length} onClick={agregar}>
            {!seleccion.length
              ? 'Elegí uno o más talles'
              : consultas.length === seleccion.length
                ? 'Agregar como consulta'
                : `Agregar al carrito (${unidades})`}
          </button>
        </>
      }
    >
      {/* Las fotos cambian al elegir otro color, sin recargar (3.4.6.5). */}
      <div key={color.id} className="flex snap-x snap-mandatory overflow-x-auto">
        {fotos.map((f, i) => (
          <img
            key={f.path}
            src={url(f.path)}
            alt={`${p.nombre}, ${color.nombre}, foto ${i + 1} de ${fotos.length}`}
            loading={i ? 'lazy' : 'eager'}
            className={`aspect-[4/5] shrink-0 snap-start bg-bone object-cover ${fotos.length > 1 ? 'w-[85%]' : 'w-full'}`}
          />
        ))}
      </div>

      <div className="flex flex-col gap-6 px-4 py-6 md:px-8">
        <div>
          <h3 className="text-2xl font-semibold md:text-3xl">{p.nombre}</h3>
          <p className="mt-2 text-xl">{pesos(p.precio)}</p>
          {p.descripcion && <p className="mt-4 text-base text-graphite">{p.descripcion}</p>}
        </div>

        <div role="group" aria-label="Color">
          <p className="etiqueta mb-2">Color: {color.nombre}</p>
          <div className="flex flex-wrap gap-2">
            {p.colores.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === color.id} className="chip text-base aria-pressed:bg-ink aria-pressed:text-paper" onClick={() => setColorId(c.id)}>
                {c.nombre}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label={`Talles en ${color.nombre}`}>
          <p className="etiqueta mb-2">Talles: elegí uno o más</p>
          <div className="flex flex-wrap gap-2">
            {color.color_talle.map((t) => (
              <button
                key={t.talle}
                type="button"
                aria-pressed={!!elegido(t.talle)}
                aria-label={t.sin_stock ? `${t.talle}, sin stock` : t.talle}
                className={`chip min-w-11 justify-center text-base aria-pressed:bg-ink aria-pressed:text-paper ${t.sin_stock ? 'text-graphite line-through' : ''}`}
                onClick={() => alternar(t.talle)}
              >
                {t.talle}
              </button>
            ))}
          </div>
          {color.color_talle.some((t) => t.sin_stock) && <p className="mt-2 text-xs text-graphite">Los talles tachados están sin stock: podés pedirlos como consulta.</p>}
        </div>

        {seleccion.length > 0 && (
          <ul aria-label="Elegidos" className="border-t border-bone">
            {seleccion.map((i) => {
              const nombreColor = p.colores.find((c) => c.id === i.color)!.nombre
              const etiqueta = `${nombreColor}, talle ${i.talle}`
              return (
                <li key={`${i.color}|${i.talle}`} className="flex items-center justify-between gap-3 border-b border-bone py-2">
                  <span className="text-base">
                    {nombreColor} · Talle {i.talle}
                    {talleDe(i).sin_stock && <span className="text-graphite"> · consulta</span>}
                  </span>
                  <Cantidad valor={i.cantidad} nombre={etiqueta} onCambiar={(cantidad) => setSeleccion((s) => s.map((x) => (x === i ? { ...x, cantidad } : x)))} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Hoja>
  )
}

/** Carrito (3.4.7) y botón «Comprar», que abre WhatsApp con el pedido (3.4.8). */
function Carrito(props: { tienda: Tienda; productos: Producto[]; carrito: ItemCarrito[]; onCambiar: (c: ItemCarrito[]) => void; onCerrar: () => void }) {
  const [vaciar, setVaciar] = useState(false)

  // Los ítems de productos que ya no están (ocultos o eliminados) no se muestran. El stock y el precio son los de hoy.
  const filas = props.carrito
    .flatMap((item) => {
      const p = props.productos.find((x) => x.id === item.producto)
      const color = p?.colores.find((c) => c.id === item.color)
      const talle = color?.color_talle.find((t) => t.talle === item.talle)
      if (!p || !color || !talle) return []
      const linea: Linea = { categoria: p.categoria, nombre: p.nombre, color: color.nombre, talle: talle.talle, cantidad: item.cantidad, precio: p.precio, consulta: talle.sin_stock }
      return [{ item, linea, foto: color.color_foto[0]?.path, orden: props.productos.indexOf(p) }]
    })
    .sort((a, b) => a.orden - b.orden)
  const lineas = filas.map((f) => f.linea)
  const pedido = filas.length ? armarPedido(props.tienda.whatsapp, props.tienda.nombre, lineas) : null
  const soloConsultas = lineas.every((l) => l.consulta)

  const cambiar = (item: ItemCarrito, cantidad: number) => props.onCambiar(props.carrito.map((i) => (mismoItem(i, item) ? { ...i, cantidad } : i)))
  const quitar = (item: ItemCarrito) => props.onCambiar(props.carrito.filter((i) => !mismoItem(i, item)))

  return (
    <Hoja
      titulo="Carrito"
      onCerrar={props.onCerrar}
      pie={
        pedido && (
          <>
            {!soloConsultas && (
              <p className="mb-3 flex justify-between text-xl font-semibold">
                <span>Total</span>
                <span>{pesos(total(lineas))}</span>
              </p>
            )}
            {pedido.resumidos > 0 && (
              <p role="alert" className="mb-3 text-sm">
                Tu pedido es largo para un solo mensaje: los últimos {pedido.resumidos} ítems no entran y el mensaje avisa que se los pasás aparte.
              </p>
            )}
            <a href={pedido.url} target="_blank" rel="noopener" className="boton w-full">
              {soloConsultas ? 'Consultar por WhatsApp' : 'Comprar'}
            </a>
          </>
        )
      }
    >
      {filas.length === 0 ? (
        <div className="px-4 py-6 md:px-8">
          <p className="text-sm text-graphite">Tu carrito está vacío.</p>
          <button type="button" className="boton mt-4" onClick={props.onCerrar}>
            Ver productos
          </button>
        </div>
      ) : (
        <div className="px-4 py-2 md:px-8">
          <ul>
            {filas.map(({ item, linea: l, foto }) => (
              <li key={`${item.producto}|${item.color}|${item.talle}`} className="flex gap-3 border-b border-bone py-3">
                {foto ? <img src={url(rutaGrilla(foto))} alt="" className="h-20 w-16 shrink-0 bg-bone object-cover" /> : <span className="h-20 w-16 shrink-0 bg-bone" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base">{l.nombre}</p>
                      <p className="text-sm text-graphite">
                        {l.color} · Talle {l.talle}
                      </p>
                    </div>
                    <BotonIcono icono="borrar" etiqueta={`Quitar ${l.nombre} ${l.color} talle ${l.talle} del carrito`} onClick={() => quitar(item)} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Cantidad valor={l.cantidad} nombre={`${l.nombre} ${l.color} talle ${l.talle}`} onCambiar={(n) => cambiar(item, n)} />
                    <span className="text-base">{l.consulta ? 'Consulta, sin stock' : pesos(l.precio * l.cantidad)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {lineas.some((l) => l.consulta) && <p className="mt-3 text-xs text-graphite">Las consultas van aparte en el mensaje y no suman al total.</p>}
          {vaciar ? (
            <ConfirmarBorrado texto="¿Vaciar el carrito?" ocupado={false} onCancelar={() => setVaciar(false)} onBorrar={() => props.onCambiar([])} />
          ) : (
            <button type="button" className="etiqueta mt-4 min-h-11 text-graphite hover:text-ink" onClick={() => setVaciar(true)}>
              Vaciar carrito
            </button>
          )}
        </div>
      )}
    </Hoja>
  )
}
