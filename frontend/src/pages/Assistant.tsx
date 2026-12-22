import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Send, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { ChatResponse, Conversation } from '../lib/types'
import { Card, Spinner } from '../components/ui'

interface Message {
  role: 'user' | 'assistant'
  content: string
  used?: string[]
}

export default function Assistant() {
  const { t } = useTranslation()
  const { showToast, lang } = useApp()
  const [messages, setMessages] = useState<Message[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [history, setHistory] = useState<Conversation[]>([])
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSuggestions([t('assistant.s1'), t('assistant.s2'), t('assistant.s3'), t('assistant.s4')])
  }, [t, lang])

  useEffect(() => {
    void api.get<Conversation[]>('/api/ai/conversations').then(setHistory).catch(() => undefined)
  }, [conversationId])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  async function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setInput('')
    setMessages((current) => [...current, { role: 'user', content: question }])
    setBusy(true)
    try {
      const res = await api.post<ChatResponse>('/api/ai/chat', { message: question, conversation_id: conversationId })
      setConversationId(res.conversation_id)
      setMessages((current) => [...current, { role: 'assistant', content: res.reply, used: res.used }])
      setSuggestions(res.suggestions)
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function openConversation(id: string) {
    try {
      const convo = await api.get<Conversation>(`/api/ai/conversations/${id}`)
      setConversationId(convo.id)
      setMessages(convo.messages.map((m) => ({ role: m.role, content: m.content })))
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  function newChat() {
    setMessages([])
    setConversationId(null)
    setSuggestions([t('assistant.s1'), t('assistant.s2'), t('assistant.s3'), t('assistant.s4')])
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('assistant.title')}</h1>
          <p className="mt-1 text-sm text-navy-400">{t('assistant.sub')}</p>
        </div>
        <button onClick={newChat} className="btn-ghost">
          <Plus size={16} /> {t('assistant.newChat')}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <Card className="flex h-[calc(100vh-16rem)] min-h-[420px] flex-col p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 && (
              <div className="grid h-full place-items-center text-center">
                <div>
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-300">
                    <Sparkles size={22} />
                  </span>
                  <p className="mt-4 font-bold text-navy-900 dark:text-white">{t('assistant.empty')}</p>
                  <p className="mt-1 text-sm text-navy-400">{t('assistant.emptySub')}</p>
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    message.role === 'user'
                      ? 'bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950'
                      : 'bg-navy-50 text-navy-800 dark:bg-white/5 dark:text-navy-100'
                  }`}
                >
                  {message.content}
                  {message.used && message.used.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-navy-200/60 pt-2 dark:border-white/10">
                      <span className="text-[10px] font-semibold tracking-wide uppercase opacity-60">{t('assistant.used')}</span>
                      {message.used.map((point) => (
                        <span key={point} className="chip bg-white/70 text-[10px] text-navy-500 dark:bg-white/10 dark:text-navy-300">
                          {point}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 text-xs text-navy-400">
                <Spinner /> {t('assistant.thinking')}
              </div>
            )}
            <div ref={bottom} />
          </div>

          <div className="border-t border-navy-100 p-4 dark:border-white/10">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => void send(suggestion)}
                  className="chip bg-navy-50 text-navy-600 transition hover:bg-navy-100 dark:bg-white/5 dark:text-navy-300 dark:hover:bg-white/10"
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void send(input)
              }}
              className="flex items-center gap-2"
            >
              <input
                className="input"
                placeholder={t('assistant.placeholder')}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button type="submit" className="btn-primary shrink-0" disabled={busy || !input.trim()}>
                <Send size={16} className="rtl:-scale-x-100" />
              </button>
            </form>
          </div>
        </Card>

        <Card className="h-fit">
          <p className="label mb-3">{t('assistant.history')}</p>
          {history.length === 0 ? (
            <p className="text-xs text-navy-400">{t('assistant.empty')}</p>
          ) : (
            <ul className="space-y-1">
              {history.map((convo) => (
                <li key={convo.id}>
                  <button
                    onClick={() => void openConversation(convo.id)}
                    className={`w-full truncate rounded-lg px-2 py-1.5 text-start text-xs transition hover:bg-navy-50 dark:hover:bg-white/5 ${
                      conversationId === convo.id ? 'bg-navy-50 font-semibold dark:bg-white/10' : 'text-navy-500 dark:text-navy-300'
                    }`}
                  >
                    {convo.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
