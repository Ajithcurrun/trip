import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, inr } from './supabase'
import type { Trip, Member } from './types'

type Pay = {
  id: string; member_id: string; kind: 'payment' | 'reversal'; amount: number; paid_on: string
  method: string; reference: string | null; notes: string | null; reverses_id: string | null
  created_at: string; trip_members: { full_name: string } | null
}
const field = 'w-full rounded-lg border border-slate-300 px-3 py-2'
const blank = () => ({ member: '', amount: '', method: 'UPI', date: new Date().toISOString().slice(0, 10), reference: '', notes: '' })

export default function Payments({ trip, isAdmin }: { trip: Trip | null; isAdmin: boolean }) {
  const [members, setMembers] = useState<Member[]>([])
  const [pays, setPays] = useState<Pay[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<ReturnType<typeof blank> | null>(null)
  const [key, setKey] = useState('')            // idempotency key, one per opened form
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const [fm, setFm] = useState(''); const [fmethod, setFmethod] = useState('')
  const [from, setFrom] = useState(''); const [to, setTo] = useState('')

  const load = useCallback(async () => {
    if (!trip || !isAdmin) return
    setLoading(true)
    const [m, p] = await Promise.all([
      supabase.from('trip_members').select('*').eq('trip_id', trip.id).is('archived_at', null).order('full_name'),
      supabase.from('payments').select('*, trip_members(full_name)').eq('trip_id', trip.id)
        .order('paid_on', { ascending: false }).order('created_at', { ascending: false }),
    ])
    setMembers((m.data ?? []) as Member[]); setPays((p.data ?? []) as unknown as Pay[]); setLoading(false)
  }, [trip, isAdmin])
  useEffect(() => { load() }, [load])

  const reversed = useMemo(() => new Set(pays.filter(p => p.reverses_id).map(p => p.reverses_id)), [pays])
  const shown = pays.filter(p => (!fm || p.member_id === fm) && (!fmethod || p.method === fmethod)
    && (!from || p.paid_on >= from) && (!to || p.paid_on <= to))
  const net = shown.reduce((s, p) => s + (p.kind === 'payment' ? p.amount : -p.amount), 0)

  if (!trip) return <p className="text-slate-500">Create or select a trip first.</p>
  if (!isAdmin) return <p className="text-slate-500">Only trip admins can view and record payments.</p>

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3500) }
  const openForm = () => { setForm(blank()); setKey(crypto.randomUUID()); setErr('') }

  async function submit(e: React.FormEvent, allowOver = false) {
    e.preventDefault()
    if (!form || busy) return                       // blocks double-click submits
    const amount = Number(form.amount)
    if (!form.member) return setErr('Choose a member.')
    if (!(amount > 0)) return setErr('Enter an amount greater than zero.')
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('add_payment', {
      p_member: form.member, p_amount: amount, p_method: form.method, p_date: form.date,
      p_reference: form.reference || null, p_notes: form.notes || null, p_key: key, p_allow_overpay: allowOver,
    })
    setBusy(false)
    if (error) {
      if (error.message.includes('OVERPAYMENT') && confirm(`${error.message.replace('OVERPAYMENT: ', '')}\n\nRecord it anyway as an overpayment?`))
        return submit(e, true)
      return setErr(error.message.replace('OVERPAYMENT: ', 'Overpayment: '))
    }
    setForm(null); flash('Payment recorded.'); load()
  }
  async function reverse(p: Pay) {
    const reason = prompt(`Reverse ${inr(p.amount)} from ${p.trip_members?.full_name}? Enter a reason:`)
    if (!reason?.trim()) return
    const { error } = await supabase.rpc('reverse_payment', { p_payment: p.id, p_reason: reason.trim() })
    if (error) alert(error.message); else { flash('Payment reversed. The original stays in the history.'); load() }
  }
  function exportCsv() {
    const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [['Date', 'Member', 'Type', 'Amount', 'Method', 'Reference', 'Notes', 'Recorded at'],
      ...shown.map(p => [p.paid_on, p.trip_members?.full_name, p.kind, p.kind === 'payment' ? p.amount : -p.amount, p.method, p.reference, p.notes, p.created_at])]
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `${trip!.name}-payments.csv` }).click()
    URL.revokeObjectURL(url)
  }
  const set = (k: keyof ReturnType<typeof blank>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form!, [k]: e.target.value })

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Payments</h1>
        <div className="flex gap-2">
          <button onClick={exportCsv} disabled={!shown.length} className="rounded-lg border px-4 py-2 disabled:opacity-50">Export CSV</button>
          <button onClick={openForm} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Add payment</button>
        </div>
      </div>
      {toast && <p role="status" className="rounded-lg bg-emerald-50 p-2 text-emerald-700">{toast}</p>}
      {form && (
        <form onSubmit={submit} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
          <select className={field} value={form.member} onChange={set('member')}>
            <option value="">Select member</option>{members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select>
          <input type="number" min="0.01" step="0.01" className={field} placeholder="Amount (₹)" value={form.amount} onChange={set('amount')} />
          <select className={field} value={form.method} onChange={set('method')}>{['Cash', 'UPI', 'Bank Transfer'].map(x => <option key={x}>{x}</option>)}</select>
          <input type="date" className={field} value={form.date} onChange={set('date')} />
          <input className={field} placeholder="Transaction reference (optional)" value={form.reference} onChange={set('reference')} />
          <input className={field} placeholder="Notes (optional)" value={form.notes} onChange={set('notes')} />
          {err && <p role="alert" className="md:col-span-2 text-red-600">{err}</p>}
          <div className="md:col-span-2 flex gap-2">
            <button disabled={busy} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white disabled:opacity-60">{busy ? 'Recording…' : 'Record payment'}</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border px-4 py-2">Cancel</button>
          </div>
        </form>
      )}
      <div className="grid gap-2 rounded-2xl bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <select aria-label="Member" className={field} value={fm} onChange={e => setFm(e.target.value)}><option value="">All members</option>{members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select>
        <select aria-label="Method" className={field} value={fmethod} onChange={e => setFmethod(e.target.value)}><option value="">All methods</option>{['Cash', 'UPI', 'Bank Transfer'].map(x => <option key={x}>{x}</option>)}</select>
        <input aria-label="From" type="date" className={field} value={from} onChange={e => setFrom(e.target.value)} />
        <input aria-label="To" type="date" className={field} value={to} onChange={e => setTo(e.target.value)} />
      </div>
      {loading ? <p>Loading payments…</p> : shown.length === 0 ? <p className="text-slate-500">No payments match. Record the first one with Add payment.</p> : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b text-slate-500"><tr>{['Date', 'Member', 'Amount', 'Method', 'Reference / notes', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{shown.map(p => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="p-3">{p.paid_on}</td>
                <td className="p-3">{p.trip_members?.full_name}</td>
                <td className={`p-3 font-medium ${p.kind === 'payment' ? 'text-emerald-700' : 'text-red-600'}`}>{p.kind === 'payment' ? '' : '−'}{inr(p.amount)}</td>
                <td className="p-3">{p.method}</td>
                <td className="p-3 text-slate-600">{[p.kind === 'reversal' ? 'Reversal' : reversed.has(p.id) ? 'Reversed' : '', p.reference, p.notes].filter(Boolean).join(' · ')}</td>
                <td className="p-3 text-right">{p.kind === 'payment' && !reversed.has(p.id) && <button onClick={() => reverse(p)} className="text-red-600 underline">Reverse</button>}</td>
              </tr>))}</tbody>
            <tfoot><tr><td colSpan={2} className="p-3 font-medium">Net collected (filtered)</td><td className="p-3 font-semibold">{inr(net)}</td><td colSpan={3} /></tr></tfoot>
          </table>
        </div>
      )}
    </section>
  )
}
