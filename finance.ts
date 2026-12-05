import { supabase } from './supabase'

export const CATEGORIES = ['Transportation', 'Accommodation', 'Food', 'Tickets', 'Fuel', 'Shopping', 'Other'] as const
export type Expense = {
  id: string; trip_id: string; name: string; category: (typeof CATEGORIES)[number]
  amount: number; spent_on: string; paid_by: string | null; description: string | null
}
export type Bal = { member_id: string; full_name: string; budget: number; paid: number; remaining: number; status: string; archived?: boolean }

export function totals(bals: Bal[], expenses: Expense[]) {
  const collected = bals.reduce((s, b) => s + Number(b.paid), 0)
  const spent = expenses.reduce((s, e) => s + Number(e.amount), 0)
  const pending = bals.filter(b => !b.archived).reduce((s, b) => s + Math.max(Number(b.remaining), 0), 0)
  const byCategory = CATEGORIES.map(c => ({
    name: c, value: expenses.filter(e => e.category === c).reduce((s, e) => s + Number(e.amount), 0),
  })).filter(c => c.value > 0)
  return { collected, spent, pending, available: collected - spent, byCategory }
}

export async function loadFinance(tripId: string) {
  const [b, e] = await Promise.all([
    supabase.rpc('trip_balances', { t: tripId }),
    supabase.from('expenses').select('*').eq('trip_id', tripId).order('spent_on', { ascending: false }),
  ])
  if (b.error || e.error) throw new Error((b.error ?? e.error)!.message)
  const all = (b.data ?? []) as Bal[]
  const expenses = (e.data ?? []) as Expense[]
  // Archived members' payments still count as collected; they are hidden from lists and pending.
  return { ...totals(all, expenses), bals: all.filter(x => !x.archived), expenses }
}
