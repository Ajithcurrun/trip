import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const field = 'w-full rounded-lg border border-slate-300 px-3 py-2'

export default function Settings({ userId, email }: { userId: string; email: string }) {
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => { supabase.from('profiles').select('full_name').eq('id', userId).single().then(({ data }) => setName(data?.full_name ?? '')) }, [userId])

  async function saveName(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', userId)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Name saved.' })
  }
  async function savePw(e: React.FormEvent) {
    e.preventDefault()
    if (pw.length < 8) return setMsg({ ok: false, text: 'Use at least 8 characters.' })
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (!error) setPw('')
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Password changed.' })
  }
  return (
    <section className="max-w-md space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {msg && <p role="status" className={msg.ok ? 'text-emerald-700' : 'text-red-600'}>{msg.text}</p>}
      <form onSubmit={saveName} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-500">Signed in as {email}</p>
        <input className={field} placeholder="Full name" value={name} onChange={e => setName(e.target.value)} />
        <button className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white">Save name</button>
      </form>
      <form onSubmit={savePw} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <input type="password" className={field} placeholder="New password" value={pw} onChange={e => setPw(e.target.value)} />
        <button className="rounded-lg bg-[#0b1b3a] px-4 py-2 text-white">Change password</button>
      </form>
    </section>
  )
}
