import { useEffect, useState, useCallback } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Trip } from './types'
import AuthPage from './AuthPage'
import Trips from './Trips'
import Members from './Members'
import Payments from './Payments'
import Dashboard from './Dashboard'
import Expenses from './Expenses'
import Reports from './Reports'
import Settings from './Settings'
import ResetPassword from './ResetPassword'

const NAV = ['Dashboard', 'My Trips', 'Members', 'Payments', 'Expenses', 'Reports', 'Settings'] as const
type Page = (typeof NAV)[number]

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [trips, setTrips] = useState<Trip[]>([])
  const [tripId, setTripId] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('My Trips')
  const [menu, setMenu] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [adminOf, setAdminOf] = useState<Set<string>>(new Set())

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') setRecovering(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  const loadTrips = useCallback(async () => {
    await supabase.rpc('claim_invites')
    const acc = await supabase.from('trip_access').select('trip_id, role').eq('role', 'admin')
    setAdminOf(new Set((acc.data ?? []).map(a => a.trip_id)))
    const { data } = await supabase.from('trips').select('*').order('start_date', { ascending: false })
    const list = (data ?? []) as Trip[]
    setTrips(list)
    setTripId(cur => (cur && list.some(t => t.id === cur) ? cur : list[0]?.id ?? null))
  }, [])
  useEffect(() => { if (session) loadTrips(); else { setTrips([]); setTripId(null) } }, [session, loadTrips])

  if (!ready) return <p className="p-8">Loading…</p>
  if (!session) return <AuthPage />
  if (recovering) return <ResetPassword onDone={() => setRecovering(false)} />
  const trip = trips.find(t => t.id === tripId) ?? null
  const isAdmin = !!trip && (trip.owner_id === session.user.id || adminOf.has(trip.id))

  const go = (p: Page) => { setPage(p); setMenu(false) }
  return (
    <div className="min-h-screen md:flex bg-slate-50 text-slate-900">
      <header className="md:hidden flex items-center justify-between bg-[#0b1b3a] p-3 text-white">
        <b>TripSplit</b><button aria-label="Menu" onClick={() => setMenu(!menu)}>☰</button>
      </header>
      <aside className={`${menu ? 'block' : 'hidden'} md:block md:w-60 shrink-0 bg-[#0b1b3a] text-slate-200 p-4 space-y-1`}>
        <p className="hidden md:block text-xl font-semibold text-white mb-4">TripSplit</p>
        {trips.length > 0 && (
          <select aria-label="Active trip" value={tripId ?? ''} onChange={e => setTripId(e.target.value)}
            className="w-full mb-3 rounded-lg bg-white/10 p-2 text-sm">
            {trips.map(t => <option key={t.id} value={t.id} className="text-black">{t.name}</option>)}
          </select>
        )}
        {NAV.map(n => (
          <button key={n} onClick={() => go(n)}
            className={`block w-full rounded-lg px-3 py-2 text-left ${page === n ? 'bg-white/15 text-white' : 'hover:bg-white/10'}`}>{n}</button>
        ))}
        <button onClick={() => supabase.auth.signOut()} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10">Logout</button>
      </aside>
      <main className="flex-1 p-4 md:p-8 min-w-0">
        {page === 'My Trips' && <Trips trips={trips} activeId={tripId} userId={session.user.id}
          onSelect={id => { setTripId(id); go('Members') }} onChanged={loadTrips} />}
        {page === 'Members' && <Members trip={trip} isAdmin={isAdmin} />}
        {page === 'Payments' && <Payments trip={trip} isAdmin={isAdmin} />}
        {page === 'Reports' && <Reports trip={trip} isAdmin={isAdmin} />}
        {page === 'Settings' && <Settings userId={session.user.id} email={session.user.email ?? ''} />}
        {page === 'Dashboard' && <Dashboard trip={trip} isAdmin={isAdmin} />}
        {page === 'Expenses' && <Expenses trip={trip} isAdmin={isAdmin} />}
        {!['My Trips', 'Members', 'Payments', 'Dashboard', 'Expenses', 'Reports', 'Settings'].includes(page) && (
          <p className="text-slate-500">{page} is built in the next step.</p>
        )}
      </main>
    </div>
  )
}
