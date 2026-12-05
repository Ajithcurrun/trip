import { useCallback, useEffect, useState } from 'react'
import { supabase, inr } from './supabase'
import { CATEGORIES, loadFinance } from './finance'
import type { Expense } from './finance'
import type { Trip } from './types'

type Data = Awaited<ReturnType<typeof loadFinance>>
const field = 'w-full rounded-lg border border-slate-300 px-3 py-2'
const blank = () => ({ name: '', category: 'Food', amount: '', spent_on: new Date().toISOString().slice(0, 10), paid_by: '', description: '' })

export default function Expenses({ trip, isAdmin }: { trip: Trip | null; isAdmin: boolean }) {
  const [d, setD] = useState<Data | null>(null)
  const [form, setForm] = useState<(ReturnType<typeof blank> & { id?: string }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    if (!trip) return
    try { setD(await loadFinance(trip.id)) } catch (e) { setErr((e as Error).message) }
  }, [trip])
  useEffect(() => { setD(null); load() }, [load])

  if (!trip) return <p className="text-slate-500">Create or select a trip first.</p>

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form || busy) return
    const amount = Number(form.amount)
    if (!form.name.trim()) return setErr('Expense name is required.')
    if (!(amount > 0)) return setErr('Enter an amount greater than zero.')
    setBusy(true); setErr('')
    const row = { name: form.name.trim(), category: form.category, amount, spent_on: form.spent_on,
      paid_by: form.paid_by || null, description: form.description || null }
    const { error } = form.id
      ? await supabase.from('expenses').update(row).eq('id', form.id)
      : await supabase.from('expenses').insert({ ...row, trip_id: trip!.id })
    setBusy(false)
    if (error) return setErr(error.message)
    setForm(null); load()
  }
  async function remove(x: Expense) {
    if (!confirm(`Delete expense "${x.name}" (${inr(x.amount)})?`)) return
    const { error } = await supabase.from('expenses').delete().eq('id', x.id)
    if (error) alert(error.message); else load()
  }
  const set = (k: keyof ReturnType<typeof blank>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form!, [k]: e.target.value })

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Expenses</h1>
        {isAdmin && <button onClick={() => { setForm(blank()); setErr('') }} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Add expense</button>}
      </div>
      {d && <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[['Total expenses', d.spent, 'text-red-600'], ['Money collected', d.collected, 'text-emerald-600'], ['Remaining trip funds', d.available, d.available < 0 ? 'text-red-600' : 'text-[#0b1b3a]']].map(([l, v, c]) => (
          <div key={l as string} className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{l}</p><p className={`text-xl font-semibold ${c}`}>{inr(v as number)}</p></div>))}
      </div>}
      {d && d.byCategory.length > 0 && <div className="flex flex-wrap gap-2 text-sm">{d.byCategory.map(c => <span key={c.name} className="rounded-full bg-white px-3 py-1 shadow-sm">{c.name}: <b>{inr(c.value)}</b></span>)}</div>}
      {form && (
        <form onSubmit={save} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
          <input className={field} placeholder="Expense name" value={form.name} onChange={set('name')} />
          <select className={field} value={form.category} onChange={set('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
          <input type="number" min="0.01" step="0.01" className={field} placeholder="Amount (₹)" value={form.amount} onChange={set('amount')} />
          <input type="date" className={field} value={form.spent_on} onChange={set('spent_on')} />
          <input className={`${field} md:col-span-2`} placeholder="Paid by" value={form.paid_by} onChange={set('paid_by')} />
          <textarea className={`${field} md:col-span-2`} placeholder="Description (optional)" value={form.description} onChange={set('description')} />
          {err && <p role="alert" className="md:col-span-2 text-red-600">{err}</p>}
          <div className="md:col-span-2 flex gap-2">
            <button disabled={busy} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save expense'}</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border px-4 py-2">Cancel</button>
          </div>
        </form>)}
      {!d ? <p>Loading expenses…</p> : d.expenses.length === 0 ? <p className="text-slate-500">No expenses yet. Add the first one to start tracking spending.</p> : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b text-slate-500"><tr>{['Date', 'Expense', 'Category', 'Amount', 'Paid by', ''].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{d.expenses.map(x => (
              <tr key={x.id} className="border-b last:border-0"><td className="p-3">{x.spent_on}</td>
                <td className="p-3"><div className="font-medium">{x.name}</div><div className="text-xs text-slate-500">{x.description}</div></td>
                <td className="p-3">{x.category}</td><td className="p-3 font-medium text-red-600">{inr(x.amount)}</td><td className="p-3">{x.paid_by}</td>
                <td className="p-3 text-right space-x-2">{isAdmin && <>
                  <button onClick={() => { setErr(''); setForm({ id: x.id, name: x.name, category: x.category, amount: String(x.amount), spent_on: x.spent_on, paid_by: x.paid_by ?? '', description: x.description ?? '' }) }} className="underline">Edit</button>
                  <button onClick={() => remove(x)} className="text-red-600 underline">Delete</button></>}</td></tr>))}</tbody>
          </table></div>)}
    </section>
  )
}
