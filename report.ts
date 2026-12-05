import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Trip } from './types'
import type { Bal, Expense } from './finance'

// jsPDF's built-in fonts have no ₹ glyph, so the PDF uses "Rs."
const rs = (n: number) => 'Rs. ' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)

export function downloadCsv(filename: string, rows: unknown[][]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: filename }).click()
  URL.revokeObjectURL(url)
}

export function tripPdf(trip: Trip, bals: Bal[], expenses: Expense[],
  t: { collected: number; spent: number; pending: number; available: number; byCategory: { name: string; value: number }[] }) {
  const doc = new jsPDF()
  doc.setFontSize(18); doc.text(`${trip.name} - Financial summary`, 14, 18)
  doc.setFontSize(10)
  doc.text(`${trip.destination} | ${trip.start_date} to ${trip.end_date} | Generated ${new Date().toLocaleDateString('en-IN')}`, 14, 25)
  autoTable(doc, { startY: 31, head: [['Measure', 'Amount']], theme: 'grid', headStyles: { fillColor: [11, 27, 58] },
    body: [['Total trip budget', rs(trip.total_budget)], ['Total collected', rs(t.collected)], ['Total expenses', rs(t.spent)],
      ['Available balance', rs(t.available)], ['Pending collection', rs(t.pending)]] })
  autoTable(doc, { head: [['Member', 'Budget', 'Paid', 'Balance', 'Status']], theme: 'striped', headStyles: { fillColor: [11, 27, 58] },
    body: bals.map(b => [b.full_name, rs(b.budget), rs(b.paid), rs(b.remaining), b.status]) })
  autoTable(doc, { head: [['Category', 'Spent']], theme: 'striped', headStyles: { fillColor: [220, 38, 38] },
    body: t.byCategory.map(c => [c.name, rs(c.value)]) })
  autoTable(doc, { head: [['Date', 'Expense', 'Category', 'Paid by', 'Amount']], theme: 'striped', headStyles: { fillColor: [220, 38, 38] },
    body: expenses.map(e => [e.spent_on, e.name, e.category, e.paid_by ?? '', rs(e.amount)]) })
  doc.save(`${trip.name}-summary.pdf`)
}
