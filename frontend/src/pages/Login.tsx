import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ApiError } from '../lib/api'
import { Spinner } from '../components/ui'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex">
        <div className="absolute -end-24 -top-24 h-72 w-72 rounded-full bg-green-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -start-20 h-80 w-80 rounded-full bg-green-400/10 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-sm font-black text-navy-900">L</span>
          <span className="text-[15px] font-extrabold tracking-tight">
            LIFE <span className="text-green-400">OS</span>
          </span>
        </Link>
        <div className="relative">
          <h2 className="max-w-md text-3xl leading-tight font-extrabold">{t('landing.title')}</h2>
          <ul className="mt-8 space-y-4 text-sm text-navy-200">
            {[
              { icon: CheckCircle2, text: t('landing.f1.body') },
              { icon: Sparkles, text: t('landing.f2.body') },
              { icon: ShieldCheck, text: t('landing.f4.body') },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <Icon size={18} className="mt-0.5 shrink-0 text-green-400" />
                <span className="leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-navy-400">{t('landing.footer')}</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900 text-sm font-black text-white dark:bg-green-500 dark:text-navy-950">
                L
              </span>
              <span className="text-[15px] font-extrabold tracking-tight text-navy-900 dark:text-white">
                LIFE <span className="text-green-500">OS</span>
              </span>
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{title}</h1>
          <p className="mt-1.5 text-sm text-navy-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}

export default function Login() {
  const { t } = useTranslation()
  const { signIn } = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signIn(email.trim(), password)
      navigate('/app')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={t('auth.welcome')} subtitle={t('auth.welcomeSub')}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{t('auth.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{t('auth.password')}</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">
          {busy ? <Spinner /> : null} {busy ? t('auth.signingIn') : t('auth.signin')}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-navy-400">
        {t('auth.noAccount')}{' '}
        <Link to="/register" className="font-semibold text-green-600 hover:underline dark:text-green-400">
          {t('auth.signup')}
        </Link>
      </p>
    </AuthLayout>
  )
}
