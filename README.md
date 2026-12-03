# Mostra

Catálogo web de ropa para vendedores de Instagram y WhatsApp: cada tienda tiene su link, el comprador arma un carrito y el pedido llega ordenado por WhatsApp.

## Stack

- Vite + React + TypeScript + Tailwind CSS
- Supabase: Postgres con RLS por tienda, Auth con Google y Storage
- Cloudflare Pages (`public/_redirects` sirve la SPA en todas las rutas)

## Arranque

```bash
npm install
cp .env.example .env.local   # completar con los datos del proyecto de Supabase
npm run dev
```

Las migraciones de la base van en `supabase/migrations` (`npx supabase migration new <nombre>`).

## Publicar (Cloudflare Pages)

1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `exeromer/mostra`, rama `main`.
2. Build command `npm run build`, output `dist` (`.node-version` fija Node 22).
3. Variables de entorno (Production y Preview): `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite las incrusta al compilar: si cambian, hay que volver a desplegar.
4. Supabase → Authentication → URL Configuration: Site URL `https://mostra.uno` y en Redirect URLs `https://mostra.uno/**`, `https://mostra-c1n.pages.dev/**` y `https://*.mostra-c1n.pages.dev/**` (previews). El dominio `mostra.uno` (comprado en DonWeb) usa los DNS de Cloudflare y está conectado en el proyecto de Pages → Custom domains.
5. Google Cloud → pantalla de consentimiento de OAuth: si está en «Testing», solo entran los usuarios de prueba cargados ahí; para que entre cualquiera, publicarla.
6. Edge Function de IA: `npx supabase functions deploy rellenar-ia` y `npx supabase secrets set GROQ_API_KEY=... IA_LIMITE_DIARIO=...`.

Cada push a `main` despliega solo; otras ramas generan una preview.
