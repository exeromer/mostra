import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aplicarIA, expandirTalles, sumarTalles, validarProducto, type ProductoForm } from './producto.ts'

const valido: ProductoForm = {
  nombre: 'Remera lisa',
  descripcion: '',
  precio: '12500',
  categoria_id: 'c1',
  genero: 'unisex',
  colores: [{ key: 'a', nombre: 'Negro', talles: [{ talle: 'M', sin_stock: false }], fotos: [{ key: 'f', path: 'x.webp', vista: '' }] }],
}

test('validarProducto', () => {
  assert.deepEqual(validarProducto(valido), {})
  assert.deepEqual(Object.keys(validarProducto({ ...valido, nombre: ' ', precio: '0', genero: '', colores: [] })), [
    'nombre',
    'precio',
    'genero',
    'colores',
  ])
  assert.ok(validarProducto({ ...valido, precio: '12.500' }).precio)
  const repetido = { key: 'b', nombre: 'negro ', talles: [], fotos: [] }
  const e = validarProducto({ ...valido, colores: [...valido.colores, repetido] })
  assert.equal(e['b.nombre'], 'Ese color ya está cargado.')
  assert.ok(e['b.talles'])
  assert.equal(e['b.fotos'], 'Agregá al menos una foto.')
  const seis = Array.from({ length: 6 }, (_, i) => ({ key: `f${i}`, path: `${i}.webp`, vista: '' }))
  assert.ok(validarProducto({ ...valido, colores: [{ ...valido.colores[0], fotos: seis }] })['a.fotos'])
})

test('sumarTalles', () => {
  const r = sumarTalles([{ talle: 'M', sin_stock: true }], ['S', 'm', 'L', 'S', ' '])
  assert.deepEqual(
    r.map((t) => t.talle),
    ['M', 'S', 'L'],
  )
  assert.equal(r[0].sin_stock, true)
})

test('aplicarIA', () => {
  const cats = [{ id: 'c1', nombre: 'Remeras' }, { id: 'c2', nombre: 'Buzos' }]
  const vacio: ProductoForm = { ...valido, nombre: '', categoria_id: '', genero: '', colores: [{ key: 'v', nombre: '', talles: [], fotos: [] }] }
  const r = aplicarIA(vacio, { nombre: 'Remera oversize', descripcion: 'x'.repeat(400), categoria: 'remeras', genero: 'unisex', colores: ['Negro', 'negro', 'Blanco'], talles: ['S', 's', 'M'] }, cats)
  assert.equal(r.nombre, 'Remera oversize')
  assert.equal(r.descripcion.length, 300)
  assert.equal(r.categoria_id, 'c1')
  assert.equal(r.genero, 'unisex')
  assert.deepEqual(r.colores.map((c) => c.nombre), ['Negro', 'Blanco']) // el color vacío se reemplaza
  assert.deepEqual(r.colores[0].talles.map((t) => t.talle), ['S', 'M'])
  assert.deepEqual(validarProducto({ ...r, precio: '1' }), {
    [`${r.colores[0].key}.fotos`]: 'Agregá al menos una foto.',
    [`${r.colores[1].key}.fotos`]: 'Agregá al menos una foto.',
  })

  // Lo cargado se conserva: el color con fotos queda y no se repite; basura de la IA se ignora.
  const otro = aplicarIA(valido, { nombre: 3, categoria: 'Zapatos', genero: 'perro', colores: ['NEGRO', 'Rojo'], talles: 'S' }, cats)
  assert.equal(otro.nombre, 'Remera lisa')
  assert.equal(otro.categoria_id, 'c1')
  assert.equal(otro.genero, 'unisex')
  assert.deepEqual(otro.colores.map((c) => c.nombre), ['Negro', 'Rojo'])
  assert.equal(otro.colores[0], valido.colores[0])
  assert.deepEqual(otro.colores[1].talles, [])
})

test('expandirTalles', () => {
  assert.deepEqual(expandirTalles(['32-38']), ['32', '33', '34', '35', '36', '37', '38'])
  assert.deepEqual(expandirTalles(['s - xl', 'Único']), ['S', 'M', 'L', 'XL', 'Único'])
  assert.deepEqual(expandirTalles(['32 al 38']), expandirTalles(['32-38']))
  assert.deepEqual(expandirTalles([' xs a l ']), ['XS', 'S', 'M', 'L'])
  assert.deepEqual(expandirTalles(['XS-XXXL']), ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'])
  assert.deepEqual(expandirTalles(['38-32', 'M-XS', '1-999']), ['38-32', 'M-XS', '1-999']) // al revés o absurdo: queda igual
})
