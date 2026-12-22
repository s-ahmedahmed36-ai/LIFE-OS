import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Flame, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Habit } from '../lib/types'
import { pct, toISODate } from '../lib/format'
import { Card, EmptyState, Field, Modal, ProgressBar, Ring, Spinner } from '../components/ui'

const COLORS: Record<string, string> = {
  green: 'bg-green-500',
  blue: 'bg-sky-500',
  amber: 'bg-amber-500',
  violet: 'bg-violet-500',
  rose: 'bg-rose-500',
}

export default function Habits() {
  const { t } = useTranslation()
  const { lang, showToast } = useApp()
  const [habits, setHabits] = useState<Habit[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', frequency: 'daily' as 'daily' | 'weekly', target_per_week: 7, color: 'green' })

  const load = useCallback(async () => {
    setHabits(await api.get<Habit[]>('/api/habits?days=120'))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  const days = useMemo(() => {
    const list: string[] = []
    const today = new Date()
    for (let i = 83; i >= 0; i -= 1) {
      const date = new Date(today)
      date.setDate(today.getDate() - i)
      list.push(toISODate(date))
    }
    return list
  }, [])

  // Group the same days into calendar columns (Monday first) so the grid reads
  // like a contribution graph instead of a wall of squares.
  const weeks = useMemo(() => {
    const columns: (string | null)[][] = []
    let column: (string | null)[] = []
    const first = new Date(`${days[0]}T00:00:00`)
    const lead = (first.getDay() + 6) % 7
    for (let i = 0; i < lead; i += 1) column.push(null)
    for (const day of days) {
      column.push(day)
      if (column.length === 7) {
        columns.push(column)
        column = []
      }
    }
    if (column.length) {
      while (column.length < 7) column.push(null)
      columns.push(column)
    }
    return columns
  }, [days])

  async function toggleDay(habit: Habit, day: string) {
    const logged = habit.logs.some((log) => log.log_date === day && log.completed)
    try {
      await api.post(`/api/habits/${habit.id}/logs`, { log_date: day, completed: !logged })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.post('/api/habits', { ...form, name: form.name.trim() })
      setOpen(false)
      setForm({ name: '', frequency: 'daily', target_per_week: 7, color: 'green' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function remove(habit: Habit) {
    try {
      await api.del(`/api/habits/${habit.id}`)
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  if (loading) {
    return (
      <div className="grid h-[50vh] place-items-center">
        <Spinner className="h-7 w-7 text-green-500" />
      </div>
    )
  }

  const today = toISODate(new Date())

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('habits.title')}</h1>
          <p className="mt-1 text-sm text-navy-400">{t('habits.sub')}</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary">
          <Plus size={17} /> {t('habits.new')}
        </button>
      </div>

      {habits.length === 0 ? (
        <Card>
          <EmptyState
            title={t('habits.empty')}
            subtitle={t('habits.emptySub')}
            action={
              <button onClick={() => setOpen(true)} className="btn-accent mt-2">
                <Plus size={16} /> {t('habits.new')}
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {habits.map((habit) => {
            const logged = new Set(habit.logs.filter((log) => log.completed).map((log) => log.log_date))
            const doneToday = logged.has(today)
            const last30 = days.slice(-30).filter((day) => logged.has(day)).length
            const rate = Math.round((last30 / 30) * 100)
            const weekStart = new Date()
            weekStart.setDate(weekStart.getDate() - weekStart.getDay())
            const thisWeek = habit.logs.filter((log) => new Date(log.log_date) >= weekStart && log.completed).length
            let streak = 0
            const cursor = new Date()
            if (!logged.has(toISODate(cursor))) cursor.setDate(cursor.getDate() - 1)
            while (logged.has(toISODate(cursor))) {
              streak += 1
              cursor.setDate(cursor.getDate() - 1)
            }

            return (
              <Card key={habit.id} className="group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Ring value={rate} size={52} />
                    <div>
                      <p className="font-bold text-navy-900 dark:text-white">{habit.name}</p>
                      <p className="text-xs text-navy-400">
                        {habit.frequency === 'daily' ? t('habits.daily') : `${habit.target_per_week}× / ${t('habits.week')}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => void remove(habit)}
                    className="rounded-lg p-1.5 text-navy-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-500"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                    <Flame size={13} /> {streak} {t('habits.streak')}
                  </span>
                  <span className="text-navy-400">{pct(rate)} {t('habits.rate')}</span>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-baseline justify-between">
                    <p className="label">{lang === 'ar' ? 'آخر ١٢ أسبوعاً' : 'Last 12 weeks'}</p>
                    <span className="num text-[10px] text-navy-400">
                      {days.filter((day) => logged.has(day)).length}/{days.length}
                    </span>
                  </div>
                  <div className="flex gap-[3px]">
                    {weeks.map((week, weekIndex) => (
                      <div key={weekIndex} className="flex flex-col gap-[3px]">
                        {week.map((day, dayIndex) =>
                          day ? (
                            <button
                              key={day}
                              onClick={() => void toggleDay(habit, day)}
                              title={day}
                              aria-label={day}
                              className={`h-4 w-4 rounded-[3px] transition-transform duration-150 ease-out hover:scale-125 ${
                                logged.has(day)
                                  ? COLORS[habit.color] ?? 'bg-green-500'
                                  : 'bg-navy-900/[0.07] hover:bg-navy-900/15 dark:bg-white/10 dark:hover:bg-white/25'
                              } ${day === today ? 'ring-1 ring-navy-900/60 ring-offset-1 dark:ring-white/70' : ''}`}
                            />
                          ) : (
                            <span key={`pad-${dayIndex}`} className="h-4 w-4" />
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="flex-1">
                    <ProgressBar value={(thisWeek / habit.target_per_week) * 100} />
                  </div>
                  <span className="text-xs font-semibold text-navy-500 dark:text-navy-300">
                    {thisWeek}/{habit.target_per_week}
                  </span>
                  <button
                    onClick={() => void toggleDay(habit, today)}
                    className={`grid h-8 w-8 place-items-center rounded-full transition ${
                      doneToday
                        ? 'bg-green-500 text-white'
                        : 'border-2 border-navy-200 text-transparent hover:border-green-500 dark:border-white/20'
                    }`}
                    aria-label={t('habits.markToday')}
                  >
                    <Check size={15} strokeWidth={3} />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={open}
        title={t('habits.new')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" type="button" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn-primary" type="submit" form="habit-form" disabled={busy}>
              {busy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="habit-form" onSubmit={create} className="space-y-4">
          <Field label={t('habits.name')}>
            <input
              required
              className="input"
              placeholder={t('habits.namePlaceholder')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('habits.frequency')}>
              <select
                className="input"
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value as 'daily' | 'weekly' })}
              >
                <option value="daily">{t('habits.daily')}</option>
                <option value="weekly">{t('habits.weekly')}</option>
              </select>
            </Field>
            <Field label={t('habits.target')}>
              <input
                type="number"
                min={1}
                max={7}
                className="input"
                value={form.target_per_week}
                onChange={(e) => setForm({ ...form, target_per_week: Number(e.target.value) })}
              />
            </Field>
          </div>
          <Field label={t('common.theme')}>
            <div className="flex gap-2">
              {Object.keys(COLORS).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm({ ...form, color })}
                  className={`h-8 w-8 rounded-full ${COLORS[color]} ${form.color === color ? 'ring-2 ring-navy-900 ring-offset-2 dark:ring-white' : ''}`}
                  aria-label={color}
                />
              ))}
            </div>
          </Field>
          <p className="text-xs text-navy-400">{lang === 'ar' ? 'تقدر تعدّل أي يوم في الشبكة بعد الإنشاء.' : 'You can tick any day in the grid after creating it.'}</p>
        </form>
      </Modal>
    </div>
  )
}
