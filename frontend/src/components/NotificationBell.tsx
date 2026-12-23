import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bell, Check } from 'lucide-react'

import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { NotificationItem } from '../lib/types'

const POLL_MS = 60_000
const SEEN_KEY = 'lifeos.notified'
const ASKED_KEY = 'lifeos.notifyAsked'

function readSeen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

function ago(iso: string, lang: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return lang === 'ar' ? 'دلوقتي' : 'just now'
  if (minutes < 60) return lang === 'ar' ? `من ${minutes} دقيقة` : `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return lang === 'ar' ? `من ${hours} ساعة` : `${hours} h ago`
  const days = Math.round(hours / 24)
  return lang === 'ar' ? `من ${days} يوم` : `${days} d ago`
}

export default function NotificationBell() {
  const { t } = useTranslation()
  const { lang } = useApp()
  const navigate = useNavigate()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )
  const boxRef = useRef<HTMLDivElement | null>(null)

  /** Browser notifications only for items that are new since this browser last saw them. */
  const tell = useCallback((feed: NotificationItem[]) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const seen = new Set(readSeen())
    const fresh = feed.filter((item) => !item.read_at && !seen.has(item.id)).slice(0, 3)
    if (fresh.length === 0) return
    fresh.forEach((item) => {
      try {
        new Notification(item.title, { body: item.body ?? '', tag: item.id })
      } catch {
        // A browser that refuses to show it is not an error worth surfacing.
      }
      seen.add(item.id)
    })
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-200)))
  }, [])

  const load = useCallback(async () => {
    try {
      const feed = await api.get<{ items: NotificationItem[]; unread: number }>('/api/notifications')
      setItems(feed.items)
      setUnread(feed.unread)
      tell(feed.items)
    } catch {
      // The bell stays quiet rather than showing a false count.
    }
  }, [tell])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  async function openItem(item: NotificationItem) {
    setOpen(false)
    if (!item.read_at) {
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row)))
      setUnread((count) => Math.max(count - 1, 0))
      try {
        await api.post(`/api/notifications/${item.id}/read`)
      } catch {
        void load()
      }
    }
    navigate(item.link)
  }

  async function markAll() {
    setItems((current) => current.map((row) => ({ ...row, read_at: row.read_at ?? new Date().toISOString() })))
    setUnread(0)
    try {
      await api.post('/api/notifications/read-all')
    } catch {
      void load()
    }
  }

  async function askPermission() {
    localStorage.setItem(ASKED_KEY, '1')
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result === 'granted') tell(items)
    } catch {
      setPermission('denied')
    }
  }

  const showAsk = permission === 'default' && unread > 0 && !localStorage.getItem(ASKED_KEY)

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={() => setOpen((value) => !value)}
        className="relative grid h-8 w-8 place-items-center rounded-[8px] border border-navy-900/10 text-navy-500 transition-colors duration-150 ease-out hover:border-navy-900/20 hover:text-navy-900 dark:border-white/10 dark:text-navy-300 dark:hover:border-white/20 dark:hover:text-white"
        aria-label={t('notif.title')}
        aria-expanded={open}
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-green-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-rise absolute end-0 top-10 z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-navy-900/[0.08] bg-white shadow-[0_12px_40px_rgba(20,44,69,0.12)] dark:border-white/[0.08] dark:bg-navy-900">
          <div className="flex items-center justify-between border-b border-navy-900/[0.06] px-4 py-2.5 dark:border-white/[0.08]">
            <span className="text-[13px] font-semibold text-navy-900 dark:text-white">{t('notif.title')}</span>
            {unread > 0 && (
              <button
                onClick={() => void markAll()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-600 hover:underline dark:text-green-400"
              >
                <Check size={11} /> {t('notif.markAll')}
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-navy-400">{t('notif.empty')}</p>
          ) : (
            <ul className="max-h-[320px] divide-y divide-navy-900/[0.05] overflow-y-auto dark:divide-white/[0.06]">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => void openItem(item)}
                    className="flex w-full items-start gap-2.5 px-4 py-3 text-start transition hover:bg-navy-900/[0.02] dark:hover:bg-white/[0.04]"
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        item.read_at ? 'bg-transparent' : 'bg-green-500'
                      }`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`block text-[13px] leading-snug ${
                          item.read_at ? 'font-medium text-navy-500 dark:text-navy-400' : 'font-semibold text-navy-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.body && <span className="mt-0.5 block text-[11px] text-navy-400">{item.body}</span>}
                      <span className="mt-1 block text-[10px] text-navy-300">{ago(item.created_at, lang)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showAsk && (
            <div className="border-t border-navy-900/[0.06] bg-navy-50/60 px-4 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <p className="text-[11px] text-navy-500 dark:text-navy-300">{t('notif.enableHint')}</p>
              <button
                onClick={() => void askPermission()}
                className="mt-1.5 text-[11px] font-semibold text-green-600 hover:underline dark:text-green-400"
              >
                {t('notif.enable')}
              </button>
            </div>
          )}
          {permission === 'denied' && unread > 0 && (
            <p className="border-t border-navy-900/[0.06] px-4 py-2 text-[10px] text-navy-400 dark:border-white/[0.08]">
              {t('notif.blocked')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
