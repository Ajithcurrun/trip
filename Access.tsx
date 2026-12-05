import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Trip } from './types'

type Acc = { user_id: string; role: 'admin' | 'member'; profiles: { full_name: string } | null }
type Inv = { id: string; email: string; role: string }

export default function Access({ trip }: { trip: Trip }) {
  const [acc, setAcc] = useState<Acc[]>([]); const [inv, setInv] = useState<Inv[]>([])
  const [email, setEmail] = useState(''); const [role, setRole] = useState('member')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [a, i] = await Promise.all([
      supabase.from('trip_access').select('user_id, role, profiles(full_name)').eq('trip_id', trip.id),
      supabase.from('trip_invites').select('id, email, role').eq('trip_id', trip.id)])
    setAcc((a.data ?? []) as unknown as Acc[]); setInv((i.data ?? []) as Inv[])
  }, [trip.id])
  useEffect(() => { load() }, [load])

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    const em = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(em)) return setErr('Enter a valid email.')
    setBusy(true); setErr('')
    const { error } = await supabase.from('trip_invites').insert({ trip_id: trip.id, email: em, role })
    setBusy(false)
    if (error) return setErr(error.code === '23505' ? 'That email is already invited.' : error.message)
    setEmail(''); load()
  }
  async function revoke(table: 'trip_access' | 'trip_invites', match: Record<string, string>, label: string) {
    if (!confirm(`Remove ${label}?`)) return
    let q = supabase.from(table).delete().eq('trip_id', trip.id)
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v)
    const { error } = await q
    if (error) alert(error.message); else load()
  }
  const f = 'rounded-lg border border-slate-300 px-3 py-2'
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-medium">Who can log in to this trip</h2>
      <p className="text-sm text-slate-600">Admins can record payments and expenses. Members can view the trip, its balances and expenses. Invited people get access when they sign up or log in with the same email.</p>
      <form onSubmit={invite} className="flex flex-wrap gap-2">
        <input className={`${f} min-w-[14rem] flex-1`} placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)} />
        <select className={f} value={role} onChange={e => setRole(e.target.value)}><option value="member">Member</option><option value="admin">Admin</option></select>
        <button disabled={busy} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white disabled:opacity-60">{busy ? 'Inviting…' : 'Send invite'}</button>
      </form>
      {err && <p role="alert" className="text-red-600">{err}</p>}
      <ul className="divide-y text-sm">
        {acc.map(a => <li key={a.user_id} className="flex justify-between py-2"><span>{a.profiles?.full_name || 'Unnamed user'} <em className="text-slate-500">({a.role})</em></span>
          <button className="text-red-600 underline" onClick={() => revoke('trip_access', { user_id: a.user_id }, a.profiles?.full_name || 'this user')}>Remove</button></li>)}
        {inv.map(i => <li key={i.id} className="flex justify-between py-2"><span>{i.email} <em className="text-orange-600">(invited as {i.role})</em></span>
          <button className="text-red-600 underline" onClick={() => revoke('trip_invites', { id: i.id }, i.email)}>Cancel</button></li>)}
        {acc.length + inv.length === 0 && <li className="py-2 text-slate-500">Only you have access so far.</li>}
      </ul>
    </div>
  )
}
