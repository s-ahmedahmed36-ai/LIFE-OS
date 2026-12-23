import { useState } from 'react'
import CommandPalette from './CommandPalette'
import NotificationBell from './NotificationBell'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  CalendarCheck,
  Code2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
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
  { to: '/app/code', key: 'nav.code', icon: Code2 },
]

const MOBILE_NAV = NAV.slice(0, 4)

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-navy-900 text-[13px] font-semibold text-white dark:bg-white dark:text-navy-950">
        L
      </span>
      {!compact && (
        <span className="text-[14px] font-semibold tracking-[-0.01em] text-navy-900 dark:text-white">
          LIFE <span className="text-green-500 dark:text-green-400">OS</span>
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
      className="h-8 rounded-[8px] border border-navy-900/10 px-2 text-[11px] font-semibold text-navy-500 transition-colors duration-150 ease-out hover:border-navy-900/20 hover:text-navy-900 dark:border-white/10 dark:text-navy-300 dark:hover:border-white/20 dark:hover:text-white"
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
      className="grid h-8 w-8 place-items-center rounded-[8px] border border-navy-900/10 text-navy-500 transition-colors duration-150 ease-out hover:border-navy-900/20 hover:text-navy-900 dark:border-white/10 dark:text-navy-300 dark:hover:border-white/20 dark:hover:text-white"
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
            `group relative flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] transition-colors duration-150 ease-out ${
              isActive
                ? 'bg-navy-900/[0.05] font-semibold text-navy-900 dark:bg-white/[0.08] dark:text-white'
                : 'font-medium text-navy-500 hover:bg-navy-900/[0.03] hover:text-navy-900 dark:text-navy-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
            }`
          }
        >
          <Icon size={16} strokeWidth={1.75} />
          <span>{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-soft dark:bg-navy-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[248px] flex-col border-e border-navy-900/[0.07] bg-white px-3 py-5 lg:flex dark:border-white/[0.08] dark:bg-navy-950">
        <div className="px-1.5">
          <Logo />
        </div>
        <div className="mt-7">{nav}</div>
        <div className="mt-auto space-y-3 pt-6">
          <div className="flex items-center gap-2.5 rounded-[10px] border border-navy-900/[0.06] p-2.5 dark:border-white/[0.08]">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-navy-900 text-[10px] font-semibold text-white dark:bg-white dark:text-navy-950">
              {initials(user?.full_name ?? 'L O')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{user?.full_name}</p>
            </div>
          </div>
          <button
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] font-medium text-navy-500 transition-colors duration-150 ease-out hover:bg-navy-900/[0.03] hover:text-navy-900 dark:text-navy-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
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

      <div className="lg:ps-[248px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-navy-900/[0.07] bg-soft/80 px-4 backdrop-blur-md sm:px-6 dark:border-white/[0.08] dark:bg-navy-950/80">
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
          <h1 className="label hidden lg:block">
            {current ? t(current.key) : ''}
          </h1>
          <div className="ms-auto flex items-center gap-2">
            <button
              onClick={() => window.dispatchEvent(new Event('lifeos:palette'))}
              className="hidden items-center gap-2 rounded-xl border border-navy-900/10 px-2.5 py-1.5 text-xs text-navy-500 transition-colors hover:border-navy-900/20 hover:text-navy-700 sm:flex dark:border-white/10 dark:text-navy-300 dark:hover:text-white"
              aria-label={t('cmd.open')}
            >
              <Search size={13} />
              <span>{t('cmd.open')}</span>
              <kbd className="rounded border border-navy-900/10 px-1 text-[10px] dark:border-white/15">⌘K</kbd>
            </button>
            {user?.email?.endsWith('@lifeos.demo') && (
              <span className="chip bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300">
                {t('demo.badge')}
              </span>
            )}
            <NotificationBell />
            <LangToggle />
            <ThemeToggle />
            <span className="grid h-8 w-8 place-items-center rounded-full border border-navy-900/10 text-[10px] font-semibold text-navy-700 dark:border-white/15 dark:text-white">
              {initials(user?.full_name ?? 'L O')}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1120px] px-4 pb-24 pt-6 sm:px-6 lg:pb-8 lg:pt-8">
          <Outlet />
        </main>
      </div>

      {/* Phone navigation: four screens you actually use on a phone, plus the drawer. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-navy-900/[0.07] bg-white/95 backdrop-blur-md lg:hidden dark:border-white/[0.08] dark:bg-navy-950/95">
        {MOBILE_NAV.map(({ to, key, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-navy-900 dark:text-white' : 'text-navy-400 dark:text-navy-500'
              }`
            }
          >
            <Icon size={18} strokeWidth={1.75} />
            <span>{t(key)}</span>
          </NavLink>
        ))}
        <button
          onClick={() => setOpen(true)}
          className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-navy-400 dark:text-navy-500"
        >
          <Menu size={18} strokeWidth={1.75} />
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      <CommandPalette />
      <Toast />
    </div>
  )
}
