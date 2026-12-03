import type { ReactNode } from 'react'
import { Enlace } from './lib/ruta'

// Política de privacidad y condiciones: las pide Google para publicar el login (OAuth).
const CONTACTO = 'sahidromer@gmail.com'
const FECHA = '3 de diciembre de 2026'

function Pagina({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 p-4 text-base md:p-8 [&_h2]:etiqueta [&_h2]:mt-4 [&_li]:ml-5 [&_li]:list-disc [&_p]:text-graphite [&_li]:text-graphite">
      <Enlace href="/" className="etiqueta inline-flex min-h-11 items-center self-start hover:text-cobalt">
        Mostra
      </Enlace>
      <h1 className="text-4xl font-medium tracking-tight">{titulo}</h1>
      <p>Última actualización: {FECHA}.</p>
      {children}
      <h2>Contacto</h2>
      <p>
        Por cualquier consulta escribinos a <a className="text-ink underline" href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.
      </p>
    </main>
  )
}

export function Privacidad() {
  return (
    <Pagina titulo="Política de privacidad">
      <p>
        Mostra es un catálogo web de ropa: cada vendedor publica sus productos en un link propio y sus clientes arman un pedido que se envía por
        WhatsApp. Esta política explica qué datos usamos y para qué.
      </p>

      <h2>Vendedores</h2>
      <p>Para usar el panel ingresás con tu cuenta de Google. De Google recibimos solo tu nombre, tu correo y tu foto de perfil, para identificarte.</p>
      <p>
        También guardamos lo que cargás: los datos de la tienda (nombre, link, WhatsApp, redes y dirección, que se muestran en tu catálogo público) y
        los productos con sus fotos, precios y stock.
      </p>
      <p>
        Si usás «Rellenar con IA», el texto que escribís sobre el producto se envía a un proveedor de inteligencia artificial (Groq) para sugerir
        nombre, descripción y datos de la prenda. No se envían fotos ni datos de tu cuenta.
      </p>

      <h2>Compradores</h2>
      <p>
        Para ver un catálogo y armar un pedido no hace falta cuenta. El carrito se guarda solo en tu navegador. Al enviar el pedido se abre WhatsApp con
        el mensaje armado, y lo mandás vos directamente al vendedor: Mostra no guarda los pedidos ni tus datos de contacto.
      </p>

      <h2>Con quién se comparten</h2>
      <ul>
        <li>Supabase: base de datos, ingreso con Google y almacenamiento de fotos.</li>
        <li>Cloudflare: alojamiento de la web.</li>
        <li>Groq: solo el texto de «Rellenar con IA».</li>
      </ul>
      <p>No vendemos ni cedemos datos personales a terceros, y no usamos publicidad ni rastreadores.</p>

      <h2>Tus derechos</h2>
      <p>
        Podés pedirnos acceder a tus datos, corregirlos o eliminarlos (incluida la tienda completa) escribiendo al contacto de abajo, conforme a la Ley
        25.326 de Protección de Datos Personales. La Agencia de Acceso a la Información Pública es el órgano de control de esa ley.
      </p>
    </Pagina>
  )
}

export function Terminos() {
  return (
    <Pagina titulo="Condiciones del servicio">
      <p>Mostra está en etapa de prueba: el servicio es gratuito, puede cambiar o interrumpirse, y se ofrece tal como está.</p>
      <h2>Vendedores</h2>
      <ul>
        <li>Sos responsable de lo que publicás: productos, precios, stock y fotos, que tienen que ser tuyos o tener permiso para usarlos.</li>
        <li>No se puede publicar contenido ilegal, engañoso o que infrinja derechos de terceros. Podemos dar de baja tiendas que lo hagan.</li>
      </ul>
      <h2>Compras</h2>
      <p>
        Mostra no vende ni cobra: la compra, el pago y la entrega se acuerdan directamente entre el comprador y el vendedor por WhatsApp. Mostra no es
        parte de esa operación.
      </p>
    </Pagina>
  )
}
