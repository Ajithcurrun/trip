import { useCallback, useEffect, useState } from 'react'
import { supabase, inr } from './supabase'
import Access from './Access'
import { statusColor } from './types'
import type { Trip, Member, Balance } from './types'

const field = 'w-full rounded-lg border border-slate-300 px-3 py-2'

export default function Members({ trip, isAdmin }: { trip: Trip | null; isAdmin: boolean }) {
  const [rows, setRows] = useState<(Member & Partial<Balance>)[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<Partial<Member> | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!trip) return
    setLoading(true)
    const [m, b] = await Promise.all([
      supabase.from('trip_members').select('*').eq('trip_id', trip.id).is('archived_at', null).order('created_at'),
      supabase.rpc('trip_balances', { t: trip.id }),
    ])
    const bal = new Map<string, Balance>((b.data ?? []).map((x: Balance) => [x.member_id, x] as [string, Balance]))
    setRows(((m.data ?? []) as Member[]).map(x => ({ ...x, ...bal.get(x.id) })))
    setLoading(false)
  }, [trip])
  useEffect(() => { load() }, [load])

  if (!trip) return <p className="text-slate-500">Create or select a trip first.</p>

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form?.full_name?.trim()) return setErr('Full name is required.')
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return setErr('Enter a valid email.')
    if (!(Number(form.budget) >= 0)) return setErr('Budget cannot be negative.')
    setBusy(true); setErr('')
    const row = { full_name: form.full_name.trim(), phone: form.phone || null, email: form.email || null, budget: Number(form.budget) }
    const { error } = form.id
      ? await supabase.from('trip_members').update(row).eq('id', form.id)
      : await supabase.from('trip_members').insert({ ...row, trip_id: trip!.id })
    setBusy(false)
    if (error) return setErr(error.message)
    setForm(null); load()
  }
  async function remove(m: Member & Partial<Balance>) {
    if (!confirm(`Remove ${m.full_name}?`)) return
    const { error } = await supabase.from('trip_members').delete().eq('id', m.id)
    if (!error) return load()
    if (error.code === '23503') {   // has payment history: archive, never erase transactions
      if (!confirm(`${m.full_name} has payment records, which are kept permanently. Archive them instead? They will be hidden from the member list.`)) return
      const r = await supabase.from('trip_members').update({ archived_at: new Date().toISOString() }).eq('id', m.id)
      if (r.error) alert(r.error.message); else load()
    } else alert(error.message)
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold">Members</h1>
          <p className="text-sm text-slate-600">{trip.name} · {rows.length} of {trip.member_count} added</p></div>
        {isAdmin && <button onClick={() => { setForm({ budget: trip.budget_per_person }); setErr('') }} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Add member</button>}
      </div>
      {rows.length > trip.member_count && <p className="rounded-lg bg-orange-50 p-2 text-sm text-orange-700">You have more members than the trip's planned {trip.member_count}. Update the trip if that is intended.</p>}
      {form && (
        <form onSubmit={save} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
          <input className={field} placeholder="Full name" value={form.full_name ?? ''} onChange={e => setForm({ ...form, full_name: e.target.value })} />
          <label className="text-sm">Individual budget (₹)<input type="number" min={0} className={field} value={form.budget ?? 0} onChange={e => setForm({ ...form, budget: Number(e.target.value) })} /></label>
          <input className={field} placeholder="Phone (optional)" value={form.phone ?? ''} onChange={e => setForm({ ...form, phone: e.target.value })} />
          <input className={field} placeholder="Email (optional)" value={form.email ?? ''} onChange={e => setForm({ ...form, email: e.target.value })} />
          {err && <p role="alert" className="md:col-span-2 text-red-600">{err}</p>}
          <div className="md:col-span-2 flex gap-2">
            <button disabled={busy} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save member'}</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border px-4 py-2">Cancel</button>
          </div>
        </form>
      )}
      {loading ? <p>Loading members…</p> : rows.length === 0 ? <p className="text-slate-500">No members yet. Add the first person to start collecting payments.</p> : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b text-slate-500"><tr>
              {['Member', 'Budget', 'Paid', 'Balance', 'Status', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map(m => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="p-3"><div className="font-medium">{m.full_name}</div><div className="text-xs text-slate-500">{m.phone ?? m.email ?? ''}</div></td>
                <td className="p-3">{inr(m.budget)}</td>
                <td className="p-3 text-emerald-700">{inr(m.paid ?? 0)}</td>
                <td className="p-3 text-orange-600">{inr(m.remaining ?? m.budget)}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-1 text-xs ${statusColor[m.status ?? 'Not Paid']}`}>{m.status ?? 'Not Paid'}</span></td>
                <td className="p-3 text-right space-x-2">{isAdmin && <>
                  <button onClick={() => { setForm(m); setErr('') }} className="underline">Edit</button>
                  <button onClick={() => remove(m)} className="text-red-600 underline">Remove</button></>}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {isAdmin && <Access trip={trip} />}
    </section>
  )
}
