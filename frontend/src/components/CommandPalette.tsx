import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  CalendarCheck,
  CheckSquare,
  Plus,
  Repeat,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'

type Command = {
  id: string
  label: string
  hint?: string
  icon: typeof Search
  run: () => void
  group: 'go' | 'do'
}

/**
 * Ctrl+K / Cmd+K palette.
 *
 * Two kinds of entry: go to a screen, or do the one thing that screen is for.
 * Nothing here needs the network: it navigates, and the destination opens its
 * own create dialog from the URL, so the palette stays instant.
 */
export default function CommandPalette() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    const openPalette = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('lifeos:palette', openPalette)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('lifeos:palette', openPalette)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      // Focus after the overlay paints, otherwise the browser drops it.
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const go = (path: string) => () => {
      setOpen(false)
      navigate(path)
    }
    return [
      { id: 'new-task', label: t('cmd.newTask'), hint: t('cmd.newTaskHint'), icon: Plus, group: 'do', run: go('/app/planner?new=task') },
      { id: 'new-expense', label: t('cmd.newExpense'), hint: t('cmd.newExpenseHint'), icon: Wallet, group: 'do', run: go('/app/finance?new=transaction') },
      { id: 'dash', label: t('nav.dashboard'), icon: BarChart3, group: 'go', run: go('/app') },
      { id: 'planner', label: t('nav.planner'), icon: CalendarCheck, group: 'go', run: go('/app/planner') },
      { id: 'finance', label: t('nav.finance'), icon: Wallet, group: 'go', run: go('/app/finance') },
      { id: 'habits', label: t('nav.habits'), icon: Repeat, group: 'go', run: go('/app/habits') },
      { id: 'goals', label: t('nav.goals'), icon: Target, group: 'go', run: go('/app/goals') },
      { id: 'analytics', label: t('nav.analytics'), icon: BarChart3, group: 'go', run: go('/app/analytics') },
      { id: 'assistant', label: t('nav.assistant'), icon: Sparkles, group: 'go', run: go('/app/assistant') },
      { id: 'settings', label: t('nav.settings'), icon: SettingsIcon, group: 'go', run: go('/app/settings') },
    ]
  }, [navigate, t])

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return commands
    return commands.filter((command) => `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(needle))
  }, [commands, query])

  useEffect(() => setActive(0), [query])

  if (!open) return null

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((value) => (value + 1) % Math.max(results.length, 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((value) => (value - 1 + results.length) % Math.max(results.length, 1))
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      results[active]?.run()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-navy-950/30 px-4 pt-[12vh] backdrop-blur-[2px]" onClick={() => setOpen(false)}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-navy-900/10 bg-white shadow-[0_24px_60px_-24px_rgba(20,44,69,0.45)] dark:border-white/10 dark:bg-navy-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-navy-900/[0.07] px-4 dark:border-white/[0.08]">
          <Search size={16} className="text-navy-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('cmd.placeholder')}
            className="h-12 w-full bg-transparent text-sm text-navy-900 outline-none placeholder:text-navy-400 dark:text-white"
          />
          <kbd className="rounded border border-navy-900/10 px-1.5 py-0.5 text-[10px] text-navy-400 dark:border-white/15">esc</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto py-1.5">
          {results.length === 0 && <li className="px-4 py-6 text-center text-sm text-navy-400">{t('cmd.empty')}</li>}
          {results.map((command, index) => {
            const Icon = command.icon
            const isActive = index === active
            return (
              <li key={command.id}>
                <button
                  onMouseEnter={() => setActive(index)}
                  onClick={command.run}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-start text-sm transition-colors ${
                    isActive ? 'bg-navy-900/[0.04] dark:bg-white/[0.06]' : ''
                  }`}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-lg border border-navy-900/10 text-navy-500 dark:border-white/10 dark:text-navy-300">
                    <Icon size={14} />
                  </span>
                  <span className="flex-1 text-navy-900 dark:text-white">{command.label}</span>
                  {command.hint && <span className="text-[11px] text-navy-400">{command.hint}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-navy-900/[0.07] px-4 py-2 text-[11px] text-navy-400 dark:border-white/[0.08]">
          <span>{t('cmd.hint')}</span>
          <span className="flex items-center gap-1">
            <CheckSquare size={11} /> {t('cmd.shortcut')}
          </span>
        </div>
      </div>
    </div>
  )
}
