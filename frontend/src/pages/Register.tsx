import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { ApiError } from '../lib/api'
import { Spinner } from '../components/ui'
import { AuthLayout } from './Login'
import type { Lang } from '../lib/types'

export default function Register() {
  const { t } = useTranslation()
  const { signUp, lang } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signUp({ ...form, email: form.email.trim(), language: lang as Lang })
      navigate('/app')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={t('auth.createTitle')} subtitle={t('auth.createSub')}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{t('auth.fullname')}</span>
          <input
            required
            minLength={2}
            autoComplete="name"
            className="input"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{t('auth.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            className="input"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{t('auth.password')}</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="input"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <span className="mt-1 block text-xs text-navy-400">{t('auth.passwordHint')}</span>
        </label>
        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">
          {busy ? <Spinner /> : null} {t('auth.signup')}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-navy-400">
        {t('auth.haveAccount')}{' '}
        <Link to="/login" className="font-semibold text-green-600 hover:underline dark:text-green-400">
          {t('auth.signin')}
        </Link>
      </p>
    </AuthLayout>
  )
}
