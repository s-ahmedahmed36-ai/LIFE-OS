import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BarChart3, CalendarCheck, Moon, Repeat, Sparkles, Target, Wallet } from 'lucide-react'
import { useApp } from '../context/AppContext'

const FEATURES = [
  { icon: CalendarCheck, title: 'landing.f1.title', body: 'landing.f1.body' },
  { icon: Wallet, title: 'landing.f2.title', body: 'landing.f2.body' },
  { icon: Repeat, title: 'landing.f3.title', body: 'landing.f3.body' },
  { icon: Target, title: 'landing.f4.title', body: 'landing.f4.body' },
]

export default function Landing() {
  const { t } = useTranslation()
  const { lang, setLang, theme, toggleTheme } = useApp()
  const [demoBusy, setDemoBusy] = useState(false)

  /** One tap into a seeded demo account, in the visitor's current language. */
  async function startDemo() {
    if (demoBusy) return
    setDemoBusy(true)
    try {
      const res = await fetch(`/api/demo/session?lang=${lang}`, { method: 'POST', credentials: 'include' })
      if (!res.ok) throw new Error('demo failed')
      window.location.assign('/app')
    } catch {
      setDemoBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-soft dark:bg-navy-950">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900 text-sm font-black text-white dark:bg-green-500 dark:text-navy-950">
            L
          </span>
          <span className="text-[15px] font-extrabold tracking-tight text-navy-900 dark:text-white">
            LIFE<span className="text-green-500">OS</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void setLang(lang === 'ar' ? 'en' : 'ar')}
            className="rounded-xl border border-navy-200 px-2.5 py-1.5 text-xs font-bold text-navy-600 dark:border-white/10 dark:text-navy-200"
          >
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button
            onClick={toggleTheme}
            className="rounded-xl border border-navy-200 p-2 text-navy-600 dark:border-white/10 dark:text-navy-200"
            aria-label="Switch theme"
          >
            {theme === 'dark' ? <Moon size={16} /> : <BarChart3 size={16} />}
          </button>
          <Link to="/login" className="hidden px-3 py-2 text-sm font-semibold text-navy-600 sm:block dark:text-navy-200">
            {t('auth.signin')}
          </Link>
          <Link to="/register" className="btn-primary">
            {t('landing.cta')}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5">
        <section className="grid items-center gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div className="animate-rise">
            <span className="chip bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300">
              <Sparkles size={13} /> {t('landing.eyebrow')}
            </span>
            <h1 className="mt-5 text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-navy-900 sm:text-6xl dark:text-white">
              {t('landing.title')}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-500 dark:text-navy-300">{t('landing.sub')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register" className="btn-primary px-5 py-3 text-[15px]">
                {t('landing.cta')} <ArrowRight size={17} className="rtl:rotate-180" />
              </Link>
              <button
                onClick={() => void startDemo()}
                disabled={demoBusy}
                className="btn-ghost px-5 py-3 text-[15px] disabled:opacity-60"
              >
                {demoBusy ? '…' : t('landing.demo')}
              </button>
              <Link to="/login" className="px-2 py-3 text-[15px] font-medium text-navy-500 underline-offset-4 hover:underline dark:text-navy-300">
                {t('landing.secondary')}
              </Link>
            </div>
          </div>

          {/* A small, honest preview of the real interface */}
          <div className="animate-rise rounded-[1.75rem] border border-navy-100 bg-white p-4 shadow-[var(--shadow-pop)] dark:border-white/10 dark:bg-navy-900">
            <div className="rounded-2xl bg-navy-900 p-5 text-white">
              <p className="text-xs font-semibold tracking-wide text-navy-300 uppercase">{t('preview.today')}</p>
              <p className="mt-1 text-2xl font-extrabold">{t('preview.todayValue')}</p>
              <div className="mt-4 flex gap-2">
                <span className="chip bg-white/10">{t('preview.dueToday')}</span>
                <span className="chip bg-green-500/20 text-green-200">{t('preview.habits')}</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-navy-100 p-4 dark:border-white/10">
                <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">{t('preview.spent')}</p>
                <p className="mt-1 text-xl font-extrabold text-navy-900 dark:text-white">4,250 EGP</p>
                <div className="mt-3 h-1.5 w-full rounded-full bg-navy-100 dark:bg-white/10">
                  <div className="h-full w-[68%] rounded-full bg-green-500" />
                </div>
              </div>
              <div className="rounded-2xl border border-navy-100 p-4 dark:border-white/10">
                <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">{t('preview.goals')}</p>
                <p className="mt-1 text-xl font-extrabold text-navy-900 dark:text-white">{t('preview.goalsValue')}</p>
                <div className="mt-3 flex gap-1">
                  {[70, 40].map((v, i) => (
                    <div key={i} className="h-1.5 flex-1 rounded-full bg-navy-100 dark:bg-white/10">
                      <div className="h-full rounded-full bg-navy-900 dark:bg-green-400" style={{ width: `${v}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-2xl border border-navy-100 p-4 dark:border-white/10">
              <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">{t('preview.assistant')}</p>
              <p className="mt-1 text-sm leading-relaxed text-navy-700 dark:text-navy-200">
                {t('preview.assistantText')}
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-300">
                <Icon size={19} />
              </span>
              <h3 className="mt-4 font-bold text-navy-900 dark:text-white">{t(title)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-navy-500 dark:text-navy-300">{t(body)}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-navy-100 py-6 text-center text-xs text-navy-400 dark:border-white/10">
        {t('landing.footer')}
      </footer>
    </div>
  )
}
