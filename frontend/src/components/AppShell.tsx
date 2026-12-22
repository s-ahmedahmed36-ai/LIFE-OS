import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Repeat,
  Settings,
  Sparkles,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { initials } from '../lib/format'
import { Toast } from './ui'

const NAV = [
  { to: '/app', key: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/planner', key: 'nav.planner', icon: CalendarCheck },
  { to: '/app/finance', key: 'nav.finance', icon: Wallet },
  { to: '/app/habits', key: 'nav.habits', icon: Repeat },
  { to: '/app/goals', key: 'nav.goals', icon: Target },
  { to: '/app/analytics', key: 'nav.analytics', icon: BarChart3 },
  { to: '/app/assistant', key: 'nav.assistant', icon: Sparkles },
  { to: '/app/settings', key: 'nav.settings', icon: Settings },
]

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900 text-sm font-black text-white dark:bg-green-500 dark:text-navy-950">
        L
      </span>
      {!compact && (
        <span className="text-[15px] font-extrabold tracking-tight text-navy-900 dark:text-white">
          LIFE<span className="text-green-500">OS</span>
        </span>
      )}
    </div>
  )
}

function LangToggle() {
  const { lang, setLang } = useApp()
  return (
    <button
      onClick={() => void setLang(lang === 'ar' ? 'en' : 'ar')}
      className="rounded-xl border border-navy-200 px-2.5 py-1.5 text-xs font-bold text-navy-600 transition hover:bg-navy-50 dark:border-white/10 dark:text-navy-200 dark:hover:bg-white/10"
      aria-label="Switch language"
    >
      {lang === 'ar' ? 'EN' : 'ع'}
    </button>
  )
}

function ThemeToggle() {
  const { theme, toggleTheme } = useApp()
  return (
    <button
      onClick={toggleTheme}
      className="rounded-xl border border-navy-200 p-2 text-navy-600 transition hover:bg-navy-50 dark:border-white/10 dark:text-navy-200 dark:hover:bg-white/10"
      aria-label="Switch theme"
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

export default function AppShell() {
  const { t } = useTranslation()
  const { user, signOut } = useApp()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const current = NAV.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)))

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map(({ to, key, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-navy-900 text-white shadow-sm dark:bg-green-500 dark:text-navy-950'
                : 'text-navy-500 hover:bg-navy-50 hover:text-navy-900 dark:text-navy-300 dark:hover:bg-white/5 dark:hover:text-white'
            }`
          }
        >
          <Icon size={18} strokeWidth={2.2} />
          <span>{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-soft dark:bg-navy-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col border-e border-navy-100 bg-white px-4 py-6 lg:flex dark:border-white/8 dark:bg-navy-900">
        <div className="px-2">
          <Logo />
          <p className="mt-1 text-[11px] font-medium text-navy-400">{t('app.tagline')}</p>
        </div>
        <div className="mt-8">{nav}</div>
        <div className="mt-auto space-y-3 pt-6">
          <div className="flex items-center gap-3 rounded-xl bg-navy-50 p-3 dark:bg-white/5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-green-500 text-xs font-bold text-white">
              {initials(user?.full_name ?? 'L O')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{user?.full_name}</p>
              <p className="truncate text-xs text-navy-400">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-navy-500 transition hover:bg-navy-50 hover:text-navy-900 dark:text-navy-300 dark:hover:bg-white/5"
          >
            <LogOut size={16} /> {t('common.signout')}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute inset-y-0 start-0 flex w-[280px] flex-col bg-white px-4 py-6 dark:bg-navy-900">
            <div className="flex items-center justify-between px-2">
              <Logo />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-navy-400" aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            <div className="mt-8">{nav}</div>
            <button
              onClick={() => void signOut()}
              className="mt-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-navy-500"
            >
              <LogOut size={16} /> {t('common.signout')}
            </button>
          </div>
        </div>
      )}

      <div className="lg:ps-[264px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-navy-100 bg-soft/85 px-4 backdrop-blur-md sm:px-6 dark:border-white/8 dark:bg-navy-950/85">
          <button
            onClick={() => setOpen(true)}
            className="rounded-xl border border-navy-200 p-2 text-navy-600 lg:hidden dark:border-white/10 dark:text-navy-200"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <span className="lg:hidden">
            <Logo compact />
          </span>
          <h1 className="hidden text-sm font-semibold text-navy-500 lg:block dark:text-navy-300">
            {current ? t(current.key) : ''}
          </h1>
          <div className="ms-auto flex items-center gap-2">
            <LangToggle />
            <ThemeToggle />
            <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-900 text-xs font-bold text-white dark:bg-green-500 dark:text-navy-950">
              {initials(user?.full_name ?? 'L O')}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
      <Toast />
    </div>
  )
}
