import { useEffect, useState } from 'react'
import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { inr } from './supabase'
import { loadFinance } from './finance'
import { statusColor } from './types'
import type { Trip } from './types'

type Data = Awaited<ReturnType<typeof loadFinance>>
const PIE = ['#0b1b3a', '#dc2626', '#f97316', '#0ea5e9', '#eab308', '#8b5cf6', '#64748b']
const STATUS_FILL: Record<string, string> = { 'Not Paid': '#f97316', 'Partially Paid': '#eab308', 'Fully Paid': '#16a34a', Overpaid: '#0ea5e9' }

export default function Dashboard({ trip }: { trip: Trip | null; isAdmin?: boolean }) {
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!trip) return
    setD(null); setErr('')
    loadFinance(trip.id).then(setD).catch(e => setErr(e.message))
  }, [trip])

  if (!trip) return <p className="text-slate-500">Create a trip to see your dashboard.</p>
  if (err) return <p role="alert" className="text-red-600">{err}</p>
  if (!d) return <p>Loading dashboard…</p>

  const cards = [
    ['Total trip budget', inr(trip.total_budget), 'text-[#0b1b3a]'],
    ['Collected', inr(d.collected), 'text-emerald-600'],
    ['Expenses', inr(d.spent), 'text-red-600'],
    ['Available balance', inr(d.available), d.available < 0 ? 'text-red-600' : 'text-[#0b1b3a]'],
    ['Members', `${d.bals.length}`, 'text-[#0b1b3a]'],
    ['Pending collection', inr(d.pending), 'text-orange-600'],
  ]
  const pct = trip.total_budget > 0 ? Math.min(100, (d.collected / trip.total_budget) * 100) : 0
  const statusCounts = Object.keys(STATUS_FILL).map(s => ({ name: s, count: d.bals.filter(b => b.status === s).length }))

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">{trip.name}</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(([label, value, color]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p><p className={`mt-1 text-xl font-semibold ${color}`}>{value}</p>
          </div>))}
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="mb-2 flex justify-between text-sm"><span>Collection progress</span><span>{pct.toFixed(0)}% of {inr(trip.total_budget)}</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-orange-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 shadow-sm"><h2 className="mb-2 font-medium">Expenses by category</h2>
          {d.byCategory.length === 0 ? <p className="py-10 text-center text-slate-500">No expenses recorded yet.</p> : (
            <ResponsiveContainer width="100%" height={260}><PieChart>
              <Pie data={d.byCategory} dataKey="value" nameKey="name" outerRadius={90}>{d.byCategory.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie>
              <Tooltip formatter={(v: number) => inr(v)} /><Legend /></PieChart></ResponsiveContainer>)}</div>
        <div className="rounded-2xl bg-white p-4 shadow-sm"><h2 className="mb-2 font-medium">Member payment status</h2>
          <ResponsiveContainer width="100%" height={260}><BarChart data={statusCounts}>
            <XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip />
            <Bar dataKey="count" name="Members">{statusCounts.map(s => <Cell key={s.name} fill={STATUS_FILL[s.name]} />)}</Bar></BarChart></ResponsiveContainer></div>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="border-b text-slate-500"><tr>{['Member', 'Budget', 'Paid', 'Balance', 'Status'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>{d.bals.map(b => (
            <tr key={b.member_id} className="border-b last:border-0"><td className="p-3 font-medium">{b.full_name}</td><td className="p-3">{inr(b.budget)}</td>
              <td className="p-3 text-emerald-700">{inr(b.paid)}</td><td className="p-3 text-orange-600">{inr(b.remaining)}</td>
              <td className="p-3"><span className={`rounded-full px-2 py-1 text-xs ${statusColor[b.status as keyof typeof statusColor]}`}>{b.status}</span></td></tr>))}
          </tbody></table>
        {d.bals.length === 0 && <p className="p-4 text-slate-500">Add members to see their payments here.</p>}
      </div>
    </section>
  )
}
