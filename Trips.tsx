import { useState } from 'react'
import { supabase, inr } from './supabase'
import type { Trip } from './types'

type Props = { trips: Trip[]; activeId: string | null; userId: string; onSelect: (id: string) => void; onChanged: () => Promise<void> }
const blank = { name: '', destination: '', start_date: '', end_date: '', member_count: 1, budget_per_person: 0, description: '', image_url: '' }
const field = 'w-full rounded-lg border border-slate-300 px-3 py-2'

export default function Trips({ trips, activeId, userId, onSelect, onChanged }: Props) {
  const [form, setForm] = useState<typeof blank | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  function validate(f: typeof blank) {
    if (!f.name.trim() || !f.destination.trim()) return 'Trip name and destination are required.'
    if (!f.start_date || !f.end_date || f.end_date < f.start_date) return 'End date must be on or after the start date.'
    if (!(f.member_count >= 1)) return 'Add at least one member.'
    if (!(f.budget_per_person >= 0)) return 'Budget cannot be negative.'
    return ''
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    const v = validate(form); if (v) return setErr(v)
    setBusy(true); setErr('')
    const row = { ...form, description: form.description || null, image_url: form.image_url || null }
    const { error } = editId
      ? await supabase.from('trips').update(row).eq('id', editId)
      : await supabase.from('trips').insert({ ...row, owner_id: userId })
    setBusy(false)
    if (error) return setErr(error.message)
    setForm(null); setEditId(null); await onChanged()
  }
  async function remove(t: Trip) {
    if (!confirm(`Delete "${t.name}" and all its members, payments and expenses? This cannot be undone.`)) return
    const { error } = await supabase.from('trips').delete().eq('id', t.id)
    if (error) alert(error.message); else await onChanged()
  }
  const num = (k: 'member_count' | 'budget_per_person') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form!, [k]: e.target.value === '' ? 0 : Number(e.target.value) })

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My trips</h1>
        <button onClick={() => { setForm(blank); setEditId(null) }} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">New trip</button>
      </div>
      {form && (
        <form onSubmit={save} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
          <input className={field} placeholder="Trip name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className={field} placeholder="Destination" value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} />
          <label className="text-sm">Start date<input type="date" className={field} value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></label>
          <label className="text-sm">End date<input type="date" className={field} value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} /></label>
          <label className="text-sm">Members<input type="number" min={1} className={field} value={form.member_count} onChange={num('member_count')} /></label>
          <label className="text-sm">Budget per person (₹)<input type="number" min={0} className={field} value={form.budget_per_person} onChange={num('budget_per_person')} /></label>
          <input className={`${field} md:col-span-2`} placeholder="Image URL (optional)" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} />
          <textarea className={`${field} md:col-span-2`} placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          <p className="md:col-span-2 font-medium">Total budget: {inr(form.member_count * form.budget_per_person)}</p>
          {err && <p role="alert" className="md:col-span-2 text-red-600">{err}</p>}
          <div className="md:col-span-2 flex gap-2">
            <button disabled={busy} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save trip'}</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border px-4 py-2">Cancel</button>
          </div>
        </form>
      )}
      {trips.length === 0 && !form && <p className="text-slate-500">No trips yet. Create your first trip to start tracking payments.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {trips.map(t => (
          <article key={t.id} className={`rounded-2xl bg-white p-4 shadow-sm ${t.id === activeId ? 'ring-2 ring-emerald-500' : ''}`}>
            {t.image_url && <img src={t.image_url} alt="" className="mb-3 h-32 w-full rounded-xl object-cover" />}
            <h2 className="font-semibold">{t.name}</h2>
            <p className="text-sm text-slate-600">{t.destination} · {t.start_date} to {t.end_date}</p>
            <p className="mt-2 text-sm">{t.member_count} members × {inr(t.budget_per_person)} = <b>{inr(t.total_budget)}</b></p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <button onClick={() => onSelect(t.id)} className="rounded-lg bg-[#0b1b3a] px-3 py-1 text-white">Open</button>
              {t.owner_id === userId && <>
                <button onClick={() => { setEditId(t.id); setErr(''); setForm({ ...t, description: t.description ?? '', image_url: t.image_url ?? '' }) }} className="rounded-lg border px-3 py-1">Edit</button>
                <button onClick={() => remove(t)} className="rounded-lg border border-red-300 px-3 py-1 text-red-600">Delete</button>
              </>}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
