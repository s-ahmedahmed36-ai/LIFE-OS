import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Check, Clock, MapPin, Plus } from 'lucide-react'

import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Event, Habit, Task } from '../lib/types'
import { longDate, number as fmtNumber, timeLabel, toISODate } from '../lib/format'
import { Card, EmptyState, SectionTitle, Skeleton } from '../components/ui'

function greetingKey(hour: number) {
  if (hour < 12) return 'dash.greetingMorning'
  if (hour < 18) return 'dash.greetingAfternoon'
  return 'dash.greetingEvening'
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function daysAway(iso: string) {
  const target = startOfDay(new Date(iso))
  const today = startOfDay(new Date())
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

/** The home screen answers three questions and nothing else:
 *  what is on today, which habits are still open today, and what is the next
 *  exam or deadline. Everything else lives on its own page. */
export default function Dashboard() {
  const { t } = useTranslation()
  const { user, lang, showToast } = useApp()
  const [tasks, setTasks] = useState<Task[]>([])
  const [habits, setHabits] = useState<Habit[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [quick, setQuick] = useState('')
  const [busyHabit, setBusyHabit] = useState<string | null>(null)

  const load = useCallback(async () => {
    const today = new Date()
    const from = startOfDay(today)
    const to = new Date(from.getTime() + 86_400_000)
    const [taskList, habitList, eventList] = await Promise.all([
      api.get<Task[]>('/api/tasks'),
      api.get<Habit[]>('/api/habits?days=30'),
      api.get<Event[]>(`/api/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`),
    ])
    setTasks(taskList)
    setHabits(habitList)
    setEvents(eventList)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  const today = new Date()
  const todayISO = toISODate(today)
  const firstName = (user?.full_name ?? '').split(' ')[0]

  const openTasks = tasks.filter((task) => task.status !== 'done')
  const dueToday = openTasks.filter((task) => task.due_at && toISODate(new Date(task.due_at)) <= todayISO)
  const todayEvents = events
    .filter((event) => toISODate(new Date(event.starts_at)) === todayISO)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())

  const activeHabits = habits.filter((habit) => habit.is_active)
  const doneToday = activeHabits.filter((habit) =>
    (habit.logs ?? []).some((log) => log.log_date.slice(0, 10) === todayISO && log.completed),
  )
  const openHabits = activeHabits.filter((habit) => !doneToday.includes(habit))

  // The plain statement: what today still has not checked off, by name.
  const unchecked = [...openHabits.map((habit) => habit.name), ...dueToday.map((task) => task.title)]

  const nowMs = Date.now()
  const ahead = [
    ...openTasks
      .filter((task) => task.due_at && new Date(task.due_at).getTime() >= nowMs)
      .map((task) => ({ id: task.id, title: task.title, at: task.due_at as string, kind: 'task' as const })),
    ...events
      .filter((event) => new Date(event.starts_at).getTime() >= nowMs)
      .map((event) => ({ id: event.id, title: event.title, at: event.starts_at, kind: 'event' as const })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
  const next = ahead[0]

  function whenText(iso: string) {
    const days = daysAway(iso)
    if (days <= 0) return t('home.todayWord')
    if (days === 1) return t('home.tomorrow')
    if (days === 2) return lang === 'ar' ? 'بعد يومين' : 'in 2 days'
    return lang === 'ar' ? `بعد ${fmtNumber(days, lang)} أيام` : `in ${fmtNumber(days, lang)} days`
  }

  async function toggleTask(task: Task) {
    const nextStatus = task.status === 'done' ? 'todo' : 'done'
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)))
    try {
      await api.patch(`/api/tasks/${task.id}`, { status: nextStatus })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
      await load()
    }
  }

  async function toggleHabit(habit: Habit) {
    const done = doneToday.some((item) => item.id === habit.id)
    setBusyHabit(habit.id)
    try {
      await api.post(`/api/habits/${habit.id}/logs`, { log_date: todayISO, completed: !done })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusyHabit(null)
    }
  }

  async function toggleBlock(event: Event) {
    const done = Boolean(event.done_at)
    setEvents((current) =>
      current.map((item) =>
        item.id === event.id ? { ...item, done_at: done ? null : new Date().toISOString() } : item,
      ),
    )
    try {
      await api.patch(`/api/events/${event.id}`, { done: !done })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
      await load()
    }
  }

  async function addQuickTask(event: React.FormEvent) {
    event.preventDefault()
    const title = quick.trim()
    if (!title) return
    setQuick('')
    // Anything added from the home screen is something for today, so it lands
    // in today's list instead of disappearing into the backlog.
    const endOfToday = new Date(startOfDay(new Date()).getTime() + 23 * 3_600_000 + 59 * 60_000)
    try {
      await api.post('/api/tasks', { title, priority: 'medium', due_at: endOfToday.toISOString() })
      await load()
      showToast(t('common.saved'))
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-8 w-64" />
        <div className="card p-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-5 h-32 w-full" />
        </div>
        <div className="card p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-5 h-24 w-full" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">{longDate(today, lang)}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">
            {t(greetingKey(today.getHours()))}
            {firstName ? ` ${firstName}` : ''}
          </h1>
        </div>
        <form onSubmit={addQuickTask} className="flex items-center gap-2">
          <input
            value={quick}
            onChange={(event) => setQuick(event.target.value)}
            placeholder={t('home.quickPlaceholder')}
            className="h-10 w-56 rounded-xl border border-navy-100 bg-white px-3 text-sm text-navy-900 placeholder:text-navy-300 focus:border-green-500 focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
          <button
            type="submit"
            className="grid h-10 w-10 place-items-center rounded-xl bg-green-500 text-white transition hover:bg-green-600"
            aria-label={t('dash.addTask')}
          >
            <Plus size={16} strokeWidth={2.5} />
          </button>
        </form>
      </header>

      {/* 1. What is on today */}
      <Card>
        <SectionTitle title={t('home.today')} subtitle={t('home.todaySub')} />
        {todayEvents.length === 0 && dueToday.length === 0 ? (
          <EmptyState title={t('home.emptyToday')} />
        ) : (
          <ul className="divide-y divide-navy-100 dark:divide-white/8">
            {todayEvents.map((event) => (
              <li key={event.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <button
                  onClick={() => void toggleBlock(event)}
                  className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition ${
                    event.done_at
                      ? 'border-green-500 bg-green-500 text-white'
                      : 'border-navy-200 text-transparent hover:border-green-500 dark:border-white/20'
                  }`}
                  aria-label={t('cal.markDone')}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold text-navy-900 dark:text-white ${event.done_at ? 'line-through opacity-60' : ''}`}>
                    {event.title}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-navy-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={10} />
                      {event.all_day ? t('cal.allDay') : timeLabel(event.starts_at, lang)}
                    </span>
                    {event.location && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin size={10} /> {event.location}
                      </span>
                    )}
                  </p>
                </div>
              </li>
            ))}
            {dueToday.map((task) => (
              <li key={task.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <button
                  onClick={() => void toggleTask(task)}
                  className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-navy-200 text-transparent transition hover:border-green-500 dark:border-white/20"
                  aria-label={t('planner.status.done')}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{task.title}</p>
                  <p className="mt-0.5 text-[11px] text-navy-400">
                    {task.due_at ? timeLabel(task.due_at, lang) : t('home.noTime')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 2. Habits still open today, and the plain statement of what is unchecked */}
      <Card>
        <SectionTitle
          title={t('home.habits')}
          subtitle={t('home.habitsSub')}
          action={
            activeHabits.length > 0 ? (
              <span className="text-xs font-semibold text-navy-400">
                {lang === 'ar'
                  ? `${fmtNumber(doneToday.length, lang)} من ${fmtNumber(activeHabits.length, lang)}`
                  : `${doneToday.length} of ${activeHabits.length}`}
              </span>
            ) : undefined
          }
        />
        {activeHabits.length === 0 ? (
          <EmptyState title={t('home.emptyHabits')} />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {activeHabits.map((habit) => {
              const done = doneToday.some((item) => item.id === habit.id)
              return (
                <li key={habit.id}>
                  <button
                    onClick={() => void toggleHabit(habit)}
                    disabled={busyHabit === habit.id}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start transition ${
                      done
                        ? 'border-green-200 bg-green-50/70 text-green-700 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300'
                        : 'border-navy-100 text-navy-700 hover:border-navy-200 dark:border-white/10 dark:text-navy-200'
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                        done ? 'border-green-500 bg-green-500 text-white' : 'border-navy-200 text-transparent dark:border-white/20'
                      }`}
                    >
                      <Check size={12} strokeWidth={3} />
                    </span>
                    <span className={`truncate text-sm font-semibold ${done ? 'line-through' : ''}`}>{habit.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p
          className={`mt-4 rounded-xl px-3 py-2.5 text-xs ${
            unchecked.length > 0
              ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'
              : 'bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300'
          }`}
        >
          {unchecked.length > 0 ? (
            <>
              <span className="font-semibold">{t('home.unchecked')}</span> {unchecked.join('، ').replace(/، /g, lang === 'ar' ? '، ' : ', ')}
            </>
          ) : (
            t('home.allClear')
          )}
        </p>
      </Card>

      {/* 3. The next exam or deadline, with the days left */}
      <Card>
        <SectionTitle title={t('home.next')} subtitle={t('home.nextSub')} />
        {!next ? (
          <EmptyState title={t('home.emptyNext')} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-navy-900 dark:text-white">{next.title}</p>
              <p className="mt-0.5 flex items-center gap-2 text-[11px] text-navy-400">
                <span className="inline-flex items-center gap-1">
                  {next.kind === 'event' ? <CalendarDays size={10} /> : <Clock size={10} />}
                  {timeLabel(next.at, lang)}
                </span>
                <span className="chip bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300">
                  {next.kind === 'event' ? t('home.kindEvent') : t('home.kindTask')}
                </span>
              </p>
            </div>
            <div className="text-end">
              {daysAway(next.at) > 0 ? (
                <>
                  <p className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">
                    {fmtNumber(daysAway(next.at), lang)}
                  </p>
                  <p className="text-[11px] font-semibold text-navy-400">{t('home.daysLeft')}</p>
                </>
              ) : (
                <p className="text-sm font-semibold text-navy-900 dark:text-white">{whenText(next.at)}</p>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
