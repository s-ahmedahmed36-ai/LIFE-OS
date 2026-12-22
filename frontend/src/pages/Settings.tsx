import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, ShieldAlert, Sparkles, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api, ApiError } from '../lib/api'
import type { Lang } from '../lib/types'
import { Card, Field, SectionTitle, Spinner } from '../components/ui'

export default function Settings() {
  const { t } = useTranslation()
  const { user, setUser, lang, setLang, showToast, signOut } = useApp()
  const [profile, setProfile] = useState({ full_name: '', timezone: '', currency: '' })
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' })
  const [deletePassword, setDeletePassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (user) setProfile({ full_name: user.full_name, timezone: user.timezone, currency: user.currency })
  }, [user])

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    setBusy('profile')
    try {
      const updated = await api.patch<typeof user>('/api/users/me', profile)
      setUser(updated)
      showToast(t('settings.saved'))
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault()
    setBusy('password')
    try {
      await api.post('/api/users/me/password', passwords)
      setPasswords({ current_password: '', new_password: '' })
      showToast(t('settings.saved'))
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function downloadData() {
    setBusy('export')
    try {
      const data = await api.get<unknown>('/api/users/me/export')
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'life-os-data.json'
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function loadSample() {
    setBusy('demo')
    try {
      await api.post('/api/demo/seed')
      showToast(t('settings.saved'))
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function clearData() {
    if (!window.confirm(t('settings.clearSub'))) return
    setBusy('clear')
    try {
      await api.del('/api/demo/data')
      showToast(t('settings.saved'))
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault()
    setBusy('delete')
    try {
      await api.del('/api/users/me', { password: deletePassword })
      setUser(null)
      await signOut().catch(() => undefined)
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : t('common.error'), 'error')
    } finally {
      setBusy(null)
    }
  }

  if (!user) return null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-navy-400">{t('settings.sub')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title={t('settings.profile')} />
          <form onSubmit={saveProfile} className="space-y-4">
            <Field label={t('settings.name')}>
              <input
                className="input"
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              />
            </Field>
            <Field label={t('settings.email')}>
              <input className="input opacity-60" value={user.email} readOnly />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('settings.timezone')}>
                <input
                  className="input"
                  value={profile.timezone}
                  onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                />
              </Field>
              <Field label={t('settings.currency')}>
                <input
                  className="input"
                  maxLength={3}
                  value={profile.currency}
                  onChange={(e) => setProfile({ ...profile, currency: e.target.value.toUpperCase() })}
                />
              </Field>
            </div>
            <Field label={t('settings.language')}>
              <div className="flex gap-2">
                {(['en', 'ar'] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => void setLang(code)}
                    className={`rounded-xl border px-3 py-1.5 text-sm font-semibold ${
                      lang === code
                        ? 'border-navy-900 bg-navy-900 text-white dark:border-green-500 dark:bg-green-500 dark:text-navy-950'
                        : 'border-navy-200 text-navy-500 dark:border-white/10 dark:text-navy-300'
                    }`}
                  >
                    {code === 'ar' ? 'العربية' : 'English'}
                  </button>
                ))}
              </div>
            </Field>
            <button className="btn-primary" type="submit" disabled={busy === 'profile'}>
              {busy === 'profile' ? <Spinner /> : null} {t('common.save')}
            </button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionTitle title={t('settings.password')} />
            <form onSubmit={changePassword} className="space-y-3">
              <Field label={t('settings.currentPassword')}>
                <input
                  type="password"
                  required
                  className="input"
                  value={passwords.current_password}
                  onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
                />
              </Field>
              <Field label={t('settings.newPassword')}>
                <input
                  type="password"
                  required
                  minLength={8}
                  className="input"
                  value={passwords.new_password}
                  onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
                />
              </Field>
              <button className="btn-ghost" type="submit" disabled={busy === 'password'}>
                {busy === 'password' ? <Spinner /> : null} {t('settings.changePassword')}
              </button>
            </form>
          </Card>

          <Card>
            <SectionTitle title={t('settings.data')} />
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-900 dark:text-white">{t('settings.export')}</p>
                  <p className="text-xs text-navy-400">{t('settings.exportSub')}</p>
                </div>
                <button onClick={() => void downloadData()} className="btn-ghost shrink-0" disabled={busy === 'export'}>
                  <Download size={15} />
                </button>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-900 dark:text-white">{t('settings.demo')}</p>
                  <p className="text-xs text-navy-400">{t('settings.demoSub')}</p>
                </div>
                <button onClick={() => void loadSample()} className="btn-ghost shrink-0" disabled={busy === 'demo'}>
                  <Sparkles size={15} />
                </button>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-900 dark:text-white">{t('settings.clear')}</p>
                  <p className="text-xs text-navy-400">{t('settings.clearSub')}</p>
                </div>
                <button onClick={() => void clearData()} className="btn-ghost shrink-0 text-rose-600" disabled={busy === 'clear'}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Card className="border-rose-200 dark:border-rose-500/20">
        <SectionTitle title={t('settings.danger')} subtitle={t('settings.deleteSub')} />
        <form onSubmit={deleteAccount} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Field label={t('settings.deleteConfirm')}>
              <input
                type="password"
                required
                className="input"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </Field>
          </div>
          <button className="btn bg-rose-600 text-white hover:bg-rose-700" type="submit" disabled={busy === 'delete'}>
            <ShieldAlert size={16} /> {t('settings.deleteAccount')}
          </button>
        </form>
      </Card>
    </div>
  )
}
