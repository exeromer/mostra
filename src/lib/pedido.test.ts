import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agregarItem, armarPedido, total, type Linea } from './pedido.ts'

const remera: Linea = { categoria: 'Remeras', nombre: 'Remera lisa', color: 'Negro', talle: 'M', cantidad: 2, precio: 10000, consulta: false }
const buzo: Linea = { categoria: 'Buzos', nombre: 'Buzo canguro', color: 'Gris', talle: 'L', cantidad: 1, precio: 30000, consulta: true }
const leer = (url: string) => decodeURIComponent(url.split('?text=')[1])

test('mensaje normal: pedido por categoría, total sin consultas y consultas sin precio', () => {
  const r = armarPedido('5491123456789', 'Tienda', [remera, buzo])
  assert.ok(r.url.startsWith('https://wa.me/5491123456789?text='))
  assert.equal(r.resumidos, 0)
  assert.equal(
    leer(r.url),
    [
      '¡Hola, Tienda! Quiero hacer este pedido:',
      '',
      '*Pedido*',
      '*Remeras*',
      '- Remera lisa (M, Negro) x2 - $20.000',
      '*Total: $20.000*',
      '',
      '*Consultas*',
      'Estos talles figuran sin stock: ¿los podés conseguir?',
      '- Buzo canguro (L, Gris) x1',
    ].join('\n'),
  )
  assert.equal(total([remera, buzo]), 20000)
})

test('si el enlace es largo pasa a compacto, y si no alcanza resume los últimos ítems', () => {
  const muchos = Array.from({ length: 60 }, (_, i) => ({ ...remera, nombre: `Remera estampada modelo ${i}` }))
  const compacto = armarPedido('5491123456789', 'Tienda', muchos.slice(0, 26))
  assert.equal(compacto.compacto, true)
  assert.equal(compacto.resumidos, 0)
  assert.ok(compacto.url.length <= 2000)

  const resumido = armarPedido('5491123456789', 'Tienda', [...muchos, buzo])
  assert.ok(resumido.url.length <= 2000)
  assert.ok(resumido.resumidos > 1)
  const t = leer(resumido.url)
  assert.ok(t.includes(`Y ${resumido.resumidos} más que te paso aparte.`))
  assert.ok(!t.includes('Buzo canguro'), 'las consultas son lo primero que se resume')
  assert.ok(t.includes('*Total: $1.200.000*'), 'el total cuenta todo el pedido')
})

test('límites: ningún carrito pasa de 2000 caracteres y el resumen cuenta bien lo que falta', () => {
  // Nombres al máximo (80), colores de 30, talles de 10 y caracteres que se agrandan al codificarse (ñ, &, #, %, emoji).
  const largo = (i: number): Linea => ({
    categoria: `Categoría ñ&#% ${i % 7}`.padEnd(40, 'x'),
    nombre: `Campera ñandú & co. #${i} 100% 🔥 `.padEnd(80, 'á'),
    color: 'Verde agua ñ&#'.padEnd(30, 'é'),
    talle: 'Único ñ'.padEnd(10, 'ü'),
    cantidad: 99,
    precio: 999_999_999,
    consulta: i % 3 === 0,
  })
  for (let n = 1; n <= 150; n++) {
    const lineas = Array.from({ length: n }, (_, i) => largo(i)).sort((a, b) => a.categoria.localeCompare(b.categoria))
    const r = armarPedido('5491123456789', 'Tienda con nombre largo ñ&#'.padEnd(60, 'ó'), lineas)
    assert.ok(r.url.length <= 2000, `${n} ítems: ${r.url.length} caracteres`)
    const t = leer(r.url) // si algo quedó mal codificado, decodeURIComponent falla
    const listados = t.split('\n').filter((l) => l.includes('Campera ñandú')).length
    assert.equal(listados + r.resumidos, n, `${n} ítems: listados + resumidos`)
    assert.ok(t.includes('&') && t.includes('#'), 'los caracteres especiales llegan enteros al mensaje')
  }
})

test('agregarItem suma la cantidad del mismo producto, color y talle', () => {
  const item = { producto: 'p', color: 'c', talle: 'M', cantidad: 2 }
  assert.deepEqual(agregarItem([item], { ...item, cantidad: 3 }), [{ ...item, cantidad: 5 }])
  assert.equal(agregarItem([item], { ...item, talle: 'L' }).length, 2)
  assert.equal(agregarItem([item], { ...item, cantidad: 500 })[0].cantidad, 99)
})
