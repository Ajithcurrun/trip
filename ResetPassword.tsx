import { useState } from 'react'
import { supabase } from './supabase'

export default function ResetPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(''); const [err, setErr] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pw.length < 8) return setErr('Use at least 8 characters.')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) setErr(error.message); else onDone()
  }
  return (
    <main className="grid min-h-screen place-items-center bg-[#0b1b3a] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6">
        <h1 className="text-xl font-semibold">Set a new password</h1>
        <input type="password" required className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="New password" value={pw} onChange={e => setPw(e.target.value)} />
        {err && <p role="alert" className="text-red-600">{err}</p>}
        <button className="w-full rounded-lg bg-emerald-600 py-2 text-white">Save password</button>
      </form>
    </main>
  )
}
