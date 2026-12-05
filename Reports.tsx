import { useEffect, useState } from 'react'
import { supabase, inr } from './supabase'
import { loadFinance } from './finance'
import { downloadCsv, tripPdf } from './report'
import type { Trip } from './types'

type Data = Awaited<ReturnType<typeof loadFinance>>

export default function Reports({ trip, isAdmin }: { trip: Trip | null; isAdmin: boolean }) {
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!trip) return
    setD(null); setErr('')
    loadFinance(trip.id).then(setD).catch(e => setErr(e.message))
  }, [trip])

  if (!trip) return <p className="text-slate-500">Create or select a trip first.</p>
  if (!isAdmin) return <p className="text-slate-500">Reports are available to trip admins.</p>
  if (err) return <p role="alert" className="text-red-600">{err}</p>
  if (!d) return <p>Loading report…</p>

  async function exportPayments() {
    const { data, error } = await supabase.from('payments').select('*, trip_members(full_name)')
      .eq('trip_id', trip!.id).order('paid_on')
    if (error) return alert(error.message)
    downloadCsv(`${trip!.name}-payments.csv`, [
      ['Date', 'Member', 'Type', 'Amount', 'Method', 'Reference', 'Notes', 'Recorded at'],
      ...(data ?? []).map((p: any) => [p.paid_on, p.trip_members?.full_name, p.kind, p.kind === 'payment' ? p.amount : -p.amount, p.method, p.reference, p.notes, p.created_at])])
  }
  const pendingRows = d.bals.filter(b => b.remaining > 0).sort((a, b) => b.remaining - a.remaining)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Reports</h1>
        <div className="flex gap-2">
          <button onClick={exportPayments} className="rounded-lg border px-4 py-2">Export payments (CSV)</button>
          <button onClick={() => tripPdf(trip, d.bals, d.expenses, d)} className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white">Download PDF summary</button>
        </div>
      </div>
      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        {[['Budget', trip.total_budget], ['Collected', d.collected], ['Expenses', d.spent], ['Available', d.available]].map(([l, v]) => (
          <div key={l as string}><p className="text-sm text-slate-500">{l}</p><p className="text-lg font-semibold">{inr(v as number)}</p></div>))}
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <h2 className="p-3 font-medium">Pending balances</h2>
        {pendingRows.length === 0 ? <p className="p-3 pt-0 text-emerald-700">Everyone has paid in full.</p> : (
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="border-y text-slate-500"><tr><th className="p-3 font-medium">Member</th><th className="p-3 font-medium">Paid</th><th className="p-3 font-medium">Still owed</th></tr></thead>
            <tbody>{pendingRows.map(b => <tr key={b.member_id} className="border-b last:border-0"><td className="p-3">{b.full_name}</td><td className="p-3">{inr(b.paid)}</td><td className="p-3 text-orange-600 font-medium">{inr(b.remaining)}</td></tr>)}
              <tr><td className="p-3 font-medium" colSpan={2}>Total pending</td><td className="p-3 font-semibold text-orange-600">{inr(d.pending)}</td></tr></tbody>
          </table>)}
      </div>
    </section>
  )
}
