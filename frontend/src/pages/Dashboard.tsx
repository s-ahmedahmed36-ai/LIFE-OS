import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { CHART, ChartTooltip, moneyTick, tickStyle } from '../components/charts'
import { ArrowRight, CalendarDays, Check, Clock, MapPin, Plus, Sparkles, Target, Wallet } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Event, Snapshot, Task } from '../lib/types'
import { dueLabel, longDate, money, monthLabel, pct, timeLabel } from '../lib/format'
import { Card, EmptyState, ProgressBar, Ring, SectionTitle, Skeleton, Spinner } from '../components/ui'

function greetingKey(hour: number) {
  if (hour < 12) return 'dash.greetingMorning'
  if (hour < 18) return 'dash.greetingAfternoon'
  return 'dash.greetingEvening'
}

export default function Dashboard() {
  const { t } = useTranslation()
  const { user, lang, showToast } = useApp()
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [brief, setBrief] = useState('')
  const [eventsError, setEventsError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [quick, setQuick] = useState('')
  const [seeding, setSeeding] = useState(false)

  const load = useCallback(async () => {
    const [overview, taskList, briefRes] = await Promise.all([
      api.get<Snapshot>('/api/analytics/overview'),
      api.get<Task[]>('/api/tasks'),
      api.get<{ reply: string }>('/api/ai/daily-brief'),
    ])
    setSnapshot(overview)
    setTasks(taskList)
    setBrief(briefRes.reply)
    setLoading(false)
  }, [])

  const loadEvents = useCallback(async () => {
    // A failed request is not the same thing as an empty calendar. Swallowing
    // the error here used to leave "nothing booked" on screen for an account
    // that had appointments, which is exactly what happened on the live site.
    try {
      setEvents(await api.get<Event[]>('/api/events?upcoming=4'))
      setEventsError(false)
    } catch {
      setEventsError(true)
    }
  }, [])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  async function toggleTask(task: Task) {
    const next = task.status === 'done' ? 'todo' : 'done'
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: next } : item)))
    try {
      await api.patch(`/api/tasks/${task.id}`, { status: next })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
      await load()
    }
  }

  async function addQuickTask(event: React.FormEvent) {
    event.preventDefault()
    if (!quick.trim()) return
    const title = quick.trim()
    setQuick('')
    try {
      await api.post('/api/tasks', { title, priority: 'medium' })
      await load()
      showToast(t('common.saved'))
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  async function seedSample() {
    setSeeding(true)
    try {
      await api.post('/api/demo/seed')
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setSeeding(false)
    }
  }

  if (loading || !snapshot) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-3 h-8 w-64" />
        </div>
        <div className="grid gap-3 lg:grid-cols-[1.25fr_1fr]">
          <div className="card p-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-4 h-10 w-48" />
            <Skeleton className="mt-3 h-3 w-32" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card p-3.5">
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="mt-3 h-6 w-10" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="card p-6 lg:col-span-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-6 h-40 w-full" />
          </div>
          <div className="card p-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-24 w-full" />
          </div>
        </div>
      </div>
    )
  }

  const currency = user?.currency ?? snapshot.user.currency
  const openTasks = tasks.filter((task) => task.status !== 'done')
  const now = new Date()
  const todayTasks = openTasks.filter((task) => task.due_at && new Date(task.due_at).toDateString() === now.toDateString())
  const overdue = openTasks.filter(
    (task) => task.due_at && new Date(task.due_at) < now && new Date(task.due_at).toDateString() !== now.toDateString(),
  )
  const isNew =
    openTasks.length === 0 &&
    snapshot.finance.series.every((m) => m.expense === 0) &&
    snapshot.habits.total_today === 0 &&
    snapshot.goals.length === 0
  const hour = now.getHours()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">{longDate(now, lang)}</p>
          <h1 className="page-title mt-1">
            {t(greetingKey(hour))}
            {lang === 'ar' ? ' ' : ', '}
            <span dir="ltr" className="inline-block">
              {user?.full_name.split(' ')[0]}
            </span>
          </h1>
          <p className="mt-1.5 text-[13px] text-navy-400">{t('dash.sub')}</p>
        </div>
        <form onSubmit={addQuickTask} className="flex w-full max-w-sm items-center gap-2">
          <input
            className="input"
            placeholder={t('planner.titlePlaceholder')}
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
          />
          <button type="submit" className="btn-accent shrink-0" aria-label={t('dash.addTask')}>
            <Plus size={17} />
          </button>
        </form>
      </div>

      {isNew && (
        <Card className="border-green-200 bg-green-50/60 dark:border-green-500/20 dark:bg-green-500/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-navy-900 dark:text-white">{t('settings.demo')}</p>
              <p className="text-sm text-navy-500 dark:text-navy-300">{t('settings.demoSub')}</p>
            </div>
            <button onClick={() => void seedSample()} disabled={seeding} className="btn-primary">
              {seeding ? <Spinner /> : <Sparkles size={16} />} {t('settings.demo')}
            </button>
          </div>
        </Card>
      )}

      {/* One number leads the screen; the rest is a quiet rail beside it. */}
      <div className="grid gap-3 lg:grid-cols-[1.25fr_1fr]">
        <Card className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <p className="label">{t('dash.kpi.spent')}</p>
            <Wallet size={15} className="text-navy-300" />
          </div>
          <p className="num mt-3 text-[2.6rem] leading-none font-semibold tracking-[-0.03em] text-navy-900 dark:text-white">
            {money(snapshot.finance.month_expense, currency, lang)}
          </p>
          <p className="mt-2.5 text-[13px] text-navy-400">
            {t('finance.net')}: {money(snapshot.finance.month_net, currency, lang)}
          </p>
        </Card>

        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: t('dash.kpi.tasksToday'),
              value: String(snapshot.tasks.due_today),
              hint: `${snapshot.tasks.open} ${lang === 'ar' ? 'مفتوحة' : 'open'}`,
              tone: '',
            },
            {
              label: t('dash.kpi.overdue'),
              value: String(snapshot.tasks.overdue),
              hint: snapshot.tasks.overdue ? t('dash.overdueHint') : t('finance.onTrack'),
              tone: snapshot.tasks.overdue ? 'text-rose-600 dark:text-rose-400' : 'text-green-600 dark:text-green-400',
            },
            {
              label: t('dash.kpi.habits'),
              value: `${snapshot.habits.done_today}/${snapshot.habits.total_today}`,
              hint: snapshot.habits.average_rate !== null ? pct(snapshot.habits.average_rate) : t('dash.emptyHabits'),
              tone: 'text-green-600 dark:text-green-400',
            },
          ].map((item) => (
            <Card key={item.label} className="flex flex-col justify-between px-3.5 py-3.5">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-navy-400">{item.label}</p>
              <p className={`num mt-2 text-[1.5rem] leading-none font-semibold tracking-[-0.02em] text-navy-900 dark:text-white ${item.tone}`}>
                {item.value}
              </p>
              <p className="mt-1.5 truncate text-[11px] text-navy-400">{item.hint}</p>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <Card>
            <SectionTitle
              title={t('dash.todayTasks')}
              subtitle={t('dash.todayTasksSub')}
              action={
                <Link to="/app/planner" className="text-xs font-semibold text-green-600 hover:underline dark:text-green-400">
                  {t('common.viewAll')}
                </Link>
              }
            />
            {todayTasks.length === 0 && overdue.length === 0 ? (
              <EmptyState title={t('dash.emptyTasks')} />
            ) : (
              <ul className="space-y-2">
                {[...overdue, ...todayTasks].slice(0, 7).map((task) => {
                  const due = dueLabel(task.due_at, lang)
                  return (
                    <li
                      key={task.id}
                      className="flex items-start gap-3 rounded-xl border border-navy-100 p-3 transition hover:border-navy-200 dark:border-white/8"
                    >
                      <button
                        onClick={() => void toggleTask(task)}
                        className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-navy-200 text-transparent transition hover:border-green-500 dark:border-white/20"
                        aria-label={t('planner.status.done')}
                      >
                        <Check size={12} strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{task.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`chip ${
                              due.tone === 'late'
                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300'
                                : due.tone === 'soon'
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                                  : 'bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300'
                            }`}
                          >
                            {due.text}
                          </span>
                          {task.due_at && <span className="text-navy-400">{timeLabel(task.due_at, lang)}</span>}
                          {task.priority === 'high' && (
                            <span className="chip bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950">
                              {t('planner.priority.high')}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle title={t('dash.spending')} subtitle={`${t('dash.spendingSub')} · ${currency}`} />
            {snapshot.finance.series.every((m) => m.expense === 0) ? (
              <EmptyState title={t('dash.emptyMoney')} />
            ) : (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={snapshot.finance.series.map((m) => ({ ...m, label: monthLabel(m.month, lang) }))} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART.green} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={CHART.green} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 6" stroke="currentColor" className="text-navy-900/[0.08] dark:text-white/[0.08]" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tickStyle} dy={6} />
                    <YAxis tickLine={false} axisLine={false} width={46} tick={tickStyle} tickFormatter={moneyTick(currency, lang)} />
                    <Tooltip
                      cursor={{ stroke: CHART.green, strokeWidth: 1, strokeDasharray: '3 3' }}
                      content={<ChartTooltip currency={currency} lang={lang} labels={{ expense: t('dash.spending') }} />}
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke={CHART.green}
                      strokeWidth={2}
                      fill="url(#spendFill)"
                      dot={false}
                      activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: CHART.green }}
                      animationDuration={CHART.animation}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-3">
          <Card className="bg-navy-900 text-white">
            <div className="flex items-center gap-2 text-green-300">
              <Sparkles size={16} />
              <span className="text-xs font-semibold tracking-wide uppercase">{t('dash.assistant')}</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-navy-100">{brief || '—'}</p>
            <Link
              to="/app/assistant"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-green-300 hover:underline"
            >
              {t('nav.assistant')} <ArrowRight size={13} className="rtl:rotate-180" />
            </Link>
          </Card>

          <Card>
            <SectionTitle
              title={t('dash.upcoming')}
              subtitle={t('dash.upcomingSub')}
              action={
                <Link to="/app/planner" className="text-xs font-semibold text-green-600 hover:underline dark:text-green-400">
                  {t('common.viewAll')}
                </Link>
              }
            />
            {eventsError ? (
              <div className="rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                <p>{t('dash.upcomingError')}</p>
                <button
                  onClick={() => void loadEvents()}
                  className="mt-2 font-semibold underline underline-offset-2"
                >
                  {t('common.retry')}
                </button>
              </div>
            ) : events.length === 0 ? (
              <EmptyState title={t('dash.upcomingEmpty')} />
            ) : (
              <ul className="space-y-2.5">
                {events.map((event) => {
                  return (
                    <li key={event.id} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-300">
                        <CalendarDays size={14} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{event.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-navy-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={10} />
                            {event.all_day
                              ? t('cal.allDay')
                              : `${dueLabel(event.starts_at, lang).text} · ${timeLabel(event.starts_at, lang)}`}
                          </span>
                          {event.location && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin size={10} /> {event.location}
                            </span>
                          )}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle title={t('dash.upNext')} subtitle={t('dash.upNextSub')} />
            {snapshot.tasks.ranked.length === 0 ? (
              <EmptyState title={t('planner.empty')} />
            ) : (
              <ul className="space-y-3">
                {snapshot.tasks.ranked.slice(0, 3).map((item, index) => (
                  <li key={item.task_id} className="flex items-center gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-bold text-navy-600 dark:bg-white/10 dark:text-navy-200">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{item.title}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1 w-full max-w-[110px] overflow-hidden rounded-full bg-navy-100 dark:bg-white/10">
                          <div className="h-full rounded-full bg-green-500" style={{ width: `${item.score}%` }} />
                        </div>
                        <span className="text-[11px] font-medium text-navy-400">
                          {item.score} · {t('dash.score')}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle
              title={t('dash.habits')}
              action={
                <Link to="/app/habits" className="text-xs font-semibold text-green-600 hover:underline dark:text-green-400">
                  {t('common.viewAll')}
                </Link>
              }
            />
            {snapshot.habits.habits.length === 0 ? (
              <EmptyState title={t('dash.emptyHabits')} />
            ) : (
              <ul className="space-y-3">
                {snapshot.habits.habits.slice(0, 4).map((habit) => (
                  <li key={habit.habit_id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy-900 dark:text-white">{habit.name}</p>
                      <p className="text-xs text-navy-400">
                        {habit.current_streak} · {t('habits.streak')}
                      </p>
                    </div>
                    <Ring value={habit.completion_rate_30d} size={38} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle
              title={t('dash.goals')}
              action={
                <Link to="/app/goals" className="text-xs font-semibold text-green-600 hover:underline dark:text-green-400">
                  {t('common.viewAll')}
                </Link>
              }
            />
            {snapshot.goals.length === 0 ? (
              <EmptyState title={t('dash.emptyGoals')} />
            ) : (
              <ul className="space-y-4">
                {snapshot.goals.slice(0, 3).map((goal) => (
                  <li key={goal.goal_id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-navy-900 dark:text-white">{goal.title}</span>
                      <span className="text-xs font-bold text-navy-500 dark:text-navy-300">{goal.progress}%</span>
                    </div>
                    <ProgressBar value={goal.progress} tone={goal.on_track === false ? 'amber' : 'green'} />
                    {goal.days_left !== null && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-navy-400">
                        <Target size={11} /> {t('goals.daysLeft', { count: goal.days_left })}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
