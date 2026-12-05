import { useState } from 'react'
import { supabase } from './supabase'

type Mode = 'login' | 'register' | 'forgot'

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    let error
    if (mode === 'login') ({ error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password }))
    else if (mode === 'register') {
      if (f.password.length < 8) { setMsg({ ok: false, text: 'Use at least 8 characters.' }); setBusy(false); return }
      ;({ error } = await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } }))
      if (!error) setMsg({ ok: true, text: 'Check your email to confirm your account.' })
    } else {
      ;({ error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin }))
      if (!error) setMsg({ ok: true, text: 'Reset link sent. Check your inbox.' })
    }
    if (error) setMsg({ ok: false, text: error.message })
    setBusy(false)
  }

  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500'
  return (
    <main className="min-h-screen grid place-items-center bg-[#0b1b3a] p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-[#0b1b3a]">TripSplit</h1>
        {mode === 'register' && <input required className={input} placeholder="Full name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />}
        <input required type="email" className={input} placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        {mode !== 'forgot' && <input required type="password" className={input} placeholder="Password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />}
        {msg && <p role="status" className={msg.ok ? 'text-emerald-700' : 'text-red-600'}>{msg.text}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white disabled:opacity-60">
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Send reset link'}
        </button>
        <div className="flex justify-between text-sm text-slate-600">
          <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Back to log in'}</button>
          {mode === 'login' && <button type="button" onClick={() => setMode('forgot')}>Forgot password?</button>}
        </div>
      </form>
    </main>
  )
}
