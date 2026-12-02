import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { useRuta } from './lib/ruta'
import { supabase } from './lib/supabase'
import Catalogo from './catalogo/Catalogo'
import Login from './panel/Login'
import Panel from './panel/Panel'

export default function App() {
  // undefined = todavía no se sabe si hay sesión
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const ruta = useRuta()
  // /<slug>, /<slug>/<producto> y /<slug>/carrito: el catálogo público, sin sesión.
  if (ruta !== '/' && ruta !== '/panel' && !ruta.startsWith('/panel/')) {
    const [, slug, sub = null] = ruta.split('/')
    return <Catalogo key={slug} slug={slug} sub={sub} />
  }

  if (session === undefined) return null
  return session ? <Panel session={session} /> : <Login />
}
