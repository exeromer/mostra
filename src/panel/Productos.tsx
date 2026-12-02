import { useEffect, useState } from 'react'
import { rutaGrilla } from '../lib/imagen'
import { formatoPrecio } from '../lib/producto'
import { Enlace, ir } from '../lib/ruta'
import { supabase } from '../lib/supabase'
import { BotonIcono, ConfirmarBorrado } from './BotonIcono'
import ProductoForm from './ProductoForm'
import { Esqueleto, Seccion } from './Seccion'

type Talle = { id: string; talle: string; sin_stock: boolean; orden: number }
type Color = { id: string; nombre: string; orden: number; color_foto: { path: string; orden: number }[]; color_talle: Talle[] }
type Fila = { id: string; nombre: string; precio: number; visible: boolean; categoria_id: string; categoria: string; colores: Color[] }

const ERROR_RED = 'No pudimos guardar el cambio. Revisá la conexión y probá de nuevo.'

const porOrden = (a: { orden: number }, b: { orden: number }) => a.orden - b.orden
const miniatura = (p: Fila) => {
  const path = p.colores[0]?.color_foto[0]?.path
  return path && supabase.storage.from('fotos').getPublicUrl(rutaGrilla(path)).data.publicUrl
}

/**
 * Lista de productos (SRS 3.4.5): miniatura, filtro por categoría, ocultar, stock por talle,
 * editar, duplicar y eliminar, y el panel para cargarlos o editarlos.
 * `abierto`: 'nuevo', el id de un producto, o null si el panel está cerrado (sale de la URL).
 * `duplicar`: el panel abre `abierto` como base de un producto nuevo.
 */
export default function Productos({ tiendaId, abierto, duplicar }: { tiendaId: string; abierto: string | null; duplicar: boolean }) {
  const [productos, setProductos] = useState<Fila[]>()
  const [categorias, setCategorias] = useState<{ id: string; nombre: string }[]>()
  const [errorCarga, setErrorCarga] = useState('')
  const [aviso, setAviso] = useState('')
  const [recargas, setRecargas] = useState(0)
  const [borrarId, setBorrarId] = useState<string | null>(null)
  const [borrando, setBorrando] = useState(false)
  const [desplegado, setDesplegado] = useState<string | null>(null)
  const [filtro, setFiltro] = useState('')

  useEffect(() => {
    Promise.all([
      supabase
        .from('producto')
        .select(
          'id, nombre, precio, visible, categoria_id, categoria!inner(nombre, tienda_id), producto_color(id, nombre, orden, color_foto(path, orden), color_talle(id, talle, sin_stock, orden))',
        )
        .eq('categoria.tienda_id', tiendaId)
        .order('created_at', { ascending: false }),
      supabase.from('categoria').select('id, nombre').eq('tienda_id', tiendaId).order('orden').order('created_at'),
    ]).then(([p, c]) => {
      if (p.error || c.error) return setErrorCarga('No pudimos cargar los productos. Revisá la conexión y recargá la página.')
      setProductos(
        p.data.map(({ producto_color, ...x }) => ({
          ...x,
          categoria: (x.categoria as unknown as { nombre: string }).nombre,
          colores: (producto_color as Color[]).sort(porOrden).map((c) => ({
            ...c,
            color_foto: c.color_foto.sort(porOrden),
            color_talle: c.color_talle.sort(porOrden),
          })),
        })),
      )
      setCategorias(c.data)
    })
  }, [tiendaId, recargas])

  const cambiarFila = (id: string, cambio: (p: Fila) => Fila) => setProductos((l) => l?.map((x) => (x.id === id ? cambio(x) : x)))

  async function alternarVisible(p: Fila) {
    const visible = !p.visible
    cambiarFila(p.id, (x) => ({ ...x, visible }))
    setAviso('')
    const { error } = await supabase.from('producto').update({ visible }).eq('id', p.id)
    if (error) {
      setAviso(ERROR_RED)
      cambiarFila(p.id, (x) => ({ ...x, visible: p.visible }))
    }
  }

  /** Stock rápido desde la lista (3.4.5.2): se guarda al tocar, sin abrir el formulario. */
  async function alternarStock(productoId: string, t: Talle) {
    const poner = (sin_stock: boolean) =>
      cambiarFila(productoId, (p) => ({
        ...p,
        colores: p.colores.map((c) => ({ ...c, color_talle: c.color_talle.map((x) => (x.id === t.id ? { ...x, sin_stock } : x)) })),
      }))
    poner(!t.sin_stock)
    setAviso('')
    const { error } = await supabase.from('color_talle').update({ sin_stock: !t.sin_stock }).eq('id', t.id)
    if (error) {
      setAviso(ERROR_RED)
      poner(t.sin_stock)
    }
  }

  async function eliminar(p: Fila) {
    setBorrando(true)
    setAviso('')
    const fotos = p.colores.flatMap((c) => c.color_foto.map((f) => f.path))
    const { error } = await supabase.from('producto').delete().eq('id', p.id)
    setBorrando(false)
    setBorrarId(null)
    if (error) return setAviso(ERROR_RED)
    setProductos((l) => l?.filter((x) => x.id !== p.id))
    // ponytail: si falla, quedan archivos sueltos en Storage; no afecta al catálogo.
    if (fotos.length) await supabase.storage.from('fotos').remove(fotos.flatMap((f) => [f, rutaGrilla(f)]))
  }

  if (errorCarga) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {errorCarga}
      </p>
    )
  }
  if (!productos || !categorias) return <Esqueleto filas={4} />

  const usadas = categorias.filter((c) => productos.some((p) => p.categoria_id === c.id))
  const filtroActivo = usadas.some((c) => c.id === filtro) ? filtro : ''
  const lista = filtroActivo ? productos.filter((p) => p.categoria_id === filtroActivo) : productos

  return (
    <Seccion titulo="Productos" bajada="Cada producto es un modelo: cargá sus colores y, en cada color, sus fotos y talles.">
      {categorias.length === 0 ? (
        <p className="text-sm text-graphite">
          Para cargar productos necesitás al menos una categoría.{' '}
          <Enlace href="/panel/categorias" className="enlace">
            Crear una categoría
          </Enlace>
        </p>
      ) : (
        <Enlace href="/panel/productos/nuevo" className="boton w-full sm:w-auto">
          Nuevo producto
        </Enlace>
      )}

      {aviso && (
        <p role="alert" className="mt-6 text-sm text-red-700">
          {aviso}
        </p>
      )}

      {productos.length === 0 ? (
        <p className="mt-10 text-sm text-graphite">Todavía no cargaste productos.</p>
      ) : (
        <>
          {usadas.length > 1 && (
            <div className="mt-10">
              <label htmlFor="filtro-categoria" className="etiqueta mb-2 block">
                Categoría
              </label>
              <select id="filtro-categoria" className="campo" value={filtroActivo} onChange={(e) => setFiltro(e.target.value)}>
                <option value="">Todas ({productos.length})</option>
                {usadas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({productos.filter((p) => p.categoria_id === c.id).length})
                  </option>
                ))}
              </select>
            </div>
          )}

          <ul className="mt-10 border-t border-bone">
            {lista.map((p) => {
              if (p.id === borrarId) {
                return (
                  <li key={p.id} className="border-b border-bone">
                    <ConfirmarBorrado
                      texto={`¿Eliminar ${p.nombre}?`}
                      detalle="Se borran también sus colores, talles y fotos. Esto no se puede deshacer."
                      ocupado={borrando}
                      onCancelar={() => setBorrarId(null)}
                      onBorrar={() => eliminar(p)}
                    />
                  </li>
                )
              }
              const foto = miniatura(p)
              const talles = p.colores.flatMap((c) => c.color_talle)
              const sinStock = talles.length > 0 && talles.every((t) => t.sin_stock)
              const abiertoAca = desplegado === p.id
              return (
                <li key={p.id} className="border-b border-bone">
                  <div className="flex items-center">
                    <Enlace
                      href={`/panel/productos/${p.id}`}
                      className={`flex min-w-0 flex-1 items-center gap-3 py-2 hover:text-graphite ${p.visible ? '' : 'text-graphite'}`}
                    >
                      {foto ? (
                        <img src={foto} alt="" loading="lazy" className={`h-14 w-11 shrink-0 bg-bone object-cover ${p.visible ? '' : 'opacity-40'}`} />
                      ) : (
                        <span className="h-14 w-11 shrink-0 bg-bone" />
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-base">{p.nombre}</span>
                        <span className="text-xs text-graphite">
                          {formatoPrecio(p.precio)} · {p.categoria}
                          {!p.visible && ' · Oculto'}
                          {sinStock && ' · Sin stock'}
                        </span>
                      </span>
                    </Enlace>
                    <BotonIcono
                      icono={p.visible ? 'ver' : 'oculto'}
                      etiqueta={p.visible ? `Ocultar ${p.nombre} del catálogo` : `Mostrar ${p.nombre} en el catálogo`}
                      aria-pressed={!p.visible}
                      onClick={() => alternarVisible(p)}
                    />
                    <BotonIcono
                      icono={abiertoAca ? 'arriba' : 'abajo'}
                      etiqueta={`Stock y acciones de ${p.nombre}`}
                      aria-expanded={abiertoAca}
                      onClick={() => setDesplegado(abiertoAca ? null : p.id)}
                    />
                  </div>

                  {abiertoAca && (
                    <div className="pb-4">
                      {p.colores.map((c) => (
                        <div key={c.id} className="mt-2">
                          <p className="etiqueta mb-2 text-graphite">{c.nombre}</p>
                          <ul className="flex flex-wrap gap-2" aria-label={`Talles de ${c.nombre}`}>
                            {c.color_talle.map((t) => (
                              <li key={t.id}>
                                <button
                                  type="button"
                                  aria-pressed={t.sin_stock}
                                  aria-label={`${c.nombre}, talle ${t.talle}: ${t.sin_stock ? 'sin stock' : 'con stock'}`}
                                  className="chip min-w-11 justify-center aria-pressed:bg-bone aria-pressed:text-graphite aria-pressed:line-through"
                                  onClick={() => alternarStock(p.id, t)}
                                >
                                  {t.talle}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      <p className="mt-2 text-xs text-graphite">Tocá un talle para marcarlo sin stock (queda tachado). Se guarda al instante.</p>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        <Enlace href={`/panel/productos/${p.id}`} className="boton">
                          Editar
                        </Enlace>
                        <Enlace href={`/panel/productos/${p.id}/duplicar`} className="boton">
                          Duplicar
                        </Enlace>
                        <button type="button" className="boton" onClick={() => setBorrarId(p.id)}>
                          Eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {abierto && (
        <ProductoForm
          key={`${abierto}${duplicar}`}
          tiendaId={tiendaId}
          productoId={abierto === 'nuevo' ? null : abierto}
          duplicar={duplicar}
          categorias={categorias}
          onCerrar={() => ir('/panel')}
          onGuardado={() => {
            ir('/panel')
            setRecargas((n) => n + 1)
          }}
        />
      )}
    </Seccion>
  )
}
