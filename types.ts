export type Trip = {
  id: string; owner_id: string; name: string; destination: string
  start_date: string; end_date: string; member_count: number
  budget_per_person: number; total_budget: number
  description: string | null; image_url: string | null
}
export type Member = {
  id: string; trip_id: string; full_name: string
  phone: string | null; email: string | null; budget: number
}
export type Balance = {
  member_id: string; paid: number; remaining: number
  status: 'Not Paid' | 'Partially Paid' | 'Fully Paid' | 'Overpaid'
}
export const statusColor: Record<Balance['status'], string> = {
  'Not Paid': 'bg-orange-100 text-orange-700',
  'Partially Paid': 'bg-amber-100 text-amber-700',
  'Fully Paid': 'bg-emerald-100 text-emerald-700',
  'Overpaid': 'bg-sky-100 text-sky-700',
}
