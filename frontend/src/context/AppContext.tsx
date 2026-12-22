import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from '../lib/api'
import type { Lang, User } from '../lib/types'
import i18n from '../i18n'

type Theme = 'light' | 'dark'

interface AppState {
  user: User | null
  loading: boolean
  lang: Lang
  dir: 'ltr' | 'rtl'
  theme: Theme
  toast: { message: string; tone: 'ok' | 'error' } | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (data: { full_name: string; email: string; password: string; language: Lang }) => Promise<void>
  signOut: () => Promise<void>
  setUser: (user: User | null) => void
  refreshUser: () => Promise<void>
  setLang: (lang: Lang) => Promise<void>
  toggleTheme: () => void
  showToast: (message: string, tone?: 'ok' | 'error') => void
}

const AppContext = createContext<AppState | null>(null)

function applyDocument(lang: Lang, theme: Theme) {
  const root = document.documentElement
  root.lang = lang
  root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  root.classList.toggle('dark', theme === 'dark')
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [lang, setLangState] = useState<Lang>((localStorage.getItem('lifeos.lang') as Lang) || 'en')
  const [theme, setTheme] = useState<Theme>(
    (localStorage.getItem('lifeos.theme') as Theme) ||
      (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  )
  const [toast, setToast] = useState<AppState['toast']>(null)

  useEffect(() => {
    applyDocument(lang, theme)
    void i18n.changeLanguage(lang)
  }, [lang, theme])

  useEffect(() => {
    // One call on load: are we already signed in?
    api
      .get<User>('/api/auth/me')
      .then((me) => {
        setUser(me)
        setLangState(me.language)
      })
      .catch((err) => {
        if (!(err instanceof ApiError) || err.status !== 401) console.error(err)
      })
      .finally(() => setLoading(false))
  }, [])

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone })
    window.setTimeout(() => setToast(null), 3200)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const me = await api.post<User>('/api/auth/login', { email, password })
    setUser(me)
    setLangState(me.language)
  }, [])

  const signUp = useCallback(
    async (data: { full_name: string; email: string; password: string; language: Lang }) => {
      const me = await api.post<User>('/api/auth/register', {
        ...data,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo',
        currency: 'EGP',
      })
      setUser(me)
      setLangState(me.language)
    },
    [],
  )

  const signOut = useCallback(async () => {
    await api.post('/api/auth/logout')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      setUser(await api.get<User>('/api/auth/me'))
    } catch {
      setUser(null)
    }
  }, [])

  const setLang = useCallback(
    async (next: Lang) => {
      localStorage.setItem('lifeos.lang', next)
      setLangState(next)
      if (user) {
        const updated = await api.patch<User>('/api/users/me', { language: next })
        setUser(updated)
        // A demo account carries sample text in the language it was created in,
        // so flipping the language re-seeds it. Otherwise the Arabic view would
        // show English task and habit names.
        if (updated.email.endsWith('@lifeos.demo')) {
          await api.del('/api/demo/data').catch(() => undefined)
          await api.post('/api/demo/seed').catch(() => undefined)
          window.location.reload()
        }
      }
    },
    [user],
  )

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      localStorage.setItem('lifeos.theme', next)
      return next
    })
  }, [])

  const value = useMemo<AppState>(
    () => ({
      user,
      loading,
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      theme,
      toast,
      signIn,
      signUp,
      signOut,
      setUser,
      refreshUser,
      setLang,
      toggleTheme,
      showToast,
    }),
    [user, loading, lang, theme, toast, signIn, signUp, signOut, refreshUser, setLang, toggleTheme, showToast],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
