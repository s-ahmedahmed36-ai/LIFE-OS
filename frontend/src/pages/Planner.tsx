import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Goal, Task } from '../lib/types'
import { dueLabel, timeLabel, toISODate } from '../lib/format'
import { Card, EmptyState, Field, Modal, Spinner } from '../components/ui'
import CalendarGrid, { dayKey, startOfWeek, type CalEvent } from '../components/calendar'

const CATEGORIES = ['study', 'work', 'home', 'health', 'bills', 'fun', 'other']
type Filter = 'all' | 'today' | 'week' | 'overdue' | 'done'

const emptyEvent = {
  title: '',
  date: '',
  start: '09:00',
  end: '10:00',
  all_day: false,
  location: '',
  notes: '',
}

const emptyForm = {
  title: '',
  description: '',
  priority: 'medium' as Task['priority'],
  status: 'todo' as Task['status'],
  category: 'study',
  due: '',
  estimated_minutes: '',
  goal_id: '',
}

export default function Planner() {
  const { t, lang } = useAppLang()
  const { showToast } = useApp()
  const [tasks, setTasks] = useState<Task[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()

  // The command palette (and any link) can ask for the create dialog directly.
  useEffect(() => {
    if (searchParams.get('new') === 'task') {
      setOpen(true)
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])
  const [editing, setEditing] = useState<Task | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)

  // ---- calendar half of the planner
  const [view, setView] = useState<'calendar' | 'tasks'>('calendar')
  const [calMode, setCalMode] = useState<'week' | 'day'>('week')
  const [anchor, setAnchor] = useState<Date>(() => new Date())
  const [events, setEvents] = useState<CalEvent[]>([])
  const [eventOpen, setEventOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalEvent | null>(null)
  const [eventForm, setEventForm] = useState(emptyEvent)
  const [eventBusy, setEventBusy] = useState(false)

  const load = useCallback(async () => {
    const [taskList, goalList] = await Promise.all([api.get<Task[]>('/api/tasks'), api.get<Goal[]>('/api/goals')])
    setTasks(taskList)
    setGoals(goalList)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  // The visible window, so the calendar only asks for what it draws.
  const range = useMemo(() => {
    if (calMode === 'day') {
      const from = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())
      return { from, to: new Date(from.getTime() + 24 * 60 * 60 * 1000) }
    }
    const from = startOfWeek(anchor)
    return { from, to: new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000) }
  }, [anchor, calMode])

  const loadEvents = useCallback(async () => {
    const list = await api.get<CalEvent[]>(
      `/api/events?from=${encodeURIComponent(range.from.toISOString())}&to=${encodeURIComponent(range.to.toISOString())}`,
    )
    setEvents(list)
  }, [range])

  useEffect(() => {
    void loadEvents().catch(() => undefined)
  }, [loadEvents])

  const week = useMemo(() => {
    const days: { iso: string; label: string; count: number; isToday: boolean }[] = []
    const now = new Date()
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(now)
      date.setDate(now.getDate() + i)
      const iso = toISODate(date)
      days.push({
        iso,
        label: new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' }).format(date),
        count: tasks.filter((task) => task.due_at && toISODate(new Date(task.due_at)) === iso && task.status !== 'done').length,
        isToday: i === 0,
      })
    }
    return days
  }, [tasks, lang])

  const filtered = useMemo(() => {
    const now = new Date()
    const endOfWeek = new Date(now)
    endOfWeek.setDate(now.getDate() + 7)
    return tasks.filter((task) => {
      if (selectedDay) return task.due_at && toISODate(new Date(task.due_at)) === selectedDay
      if (filter === 'done') return task.status === 'done'
      if (task.status === 'done') return false
      if (filter === 'today') return task.due_at && new Date(task.due_at).toDateString() === now.toDateString()
      if (filter === 'overdue') return task.due_at && new Date(task.due_at) < now
      if (filter === 'week') return task.due_at && new Date(task.due_at) <= endOfWeek
      return true
    })
  }, [tasks, filter, selectedDay])

  function shift(direction: -1 | 1) {
    const step = calMode === 'day' ? 1 : 7
    setAnchor((current) => {
      const next = new Date(current)
      next.setDate(current.getDate() + direction * step)
      return next
    })
  }

  function openNewEvent(start?: Date) {
    const when = start ?? new Date()
    const end = new Date(when.getTime() + 60 * 60 * 1000)
    const pad = (n: number) => String(n).padStart(2, '0')
    setEditingEvent(null)
    setEventForm({
      ...emptyEvent,
      date: dayKey(when),
      start: `${pad(when.getHours())}:${pad(when.getMinutes())}`,
      end: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
    })
    setEventOpen(true)
  }

  function openEventEdit(event: CalEvent) {
    const start = new Date(event.starts_at)
    const end = new Date(event.ends_at)
    const pad = (n: number) => String(n).padStart(2, '0')
    setEditingEvent(event)
    setEventForm({
      title: event.title,
      date: dayKey(start),
      start: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
      end: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
      all_day: event.all_day,
      location: event.location ?? '',
      notes: '',
    })
    setEventOpen(true)
  }

  async function submitEvent(submitEvent: React.FormEvent) {
    submitEvent.preventDefault()
    setEventBusy(true)
    const starts = new Date(`${eventForm.date}T${eventForm.start}`)
    const chosenEnd = eventForm.all_day ? new Date(`${eventForm.date}T23:59`) : new Date(`${eventForm.date}T${eventForm.end}`)
    const ends = chosenEnd > starts ? chosenEnd : new Date(starts.getTime() + 60 * 60 * 1000)
    const payload = {
      title: eventForm.title.trim(),
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      all_day: eventForm.all_day,
      location: eventForm.location.trim() || null,
      notes: eventForm.notes.trim() || null,
    }
    try {
      if (editingEvent) await api.patch(`/api/events/${editingEvent.id}`, payload)
      else await api.post('/api/events', payload)
      setEventOpen(false)
      await loadEvents()
      showToast(t('cal.saved'), 'ok')
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setEventBusy(false)
    }
  }

  async function toggleDone() {
    if (!editingEvent) return
    const done = !editingEvent.done_at
    setEventBusy(true)
    try {
      const updated = await api.patch<CalEvent>(`/api/events/${editingEvent.id}`, { done })
      setEditingEvent(updated)
      await loadEvents()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setEventBusy(false)
    }
  }

  async function removeEvent() {
    if (!editingEvent) return
    setEventBusy(true)
    try {
      await api.del(`/api/events/${editingEvent.id}`)
      setEventOpen(false)
      await loadEvents()
      showToast(t('cal.deleted'), 'ok')
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setEventBusy(false)
    }
  }

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(task: Task) {
    setEditing(task)
    setForm({
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      status: task.status,
      category: task.category ?? 'other',
      due: task.due_at ? task.due_at.slice(0, 16) : '',
      estimated_minutes: task.estimated_minutes ? String(task.estimated_minutes) : '',
      goal_id: task.goal_id ?? '',
    })
    setOpen(true)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      priority: form.priority,
      status: form.status,
      category: form.category,
      due_at: form.due ? new Date(form.due).toISOString() : null,
      estimated_minutes: form.estimated_minutes ? Number(form.estimated_minutes) : null,
      goal_id: form.goal_id || null,
    }
    try {
      if (editing) await api.patch(`/api/tasks/${editing.id}`, payload)
      else await api.post('/api/tasks', payload)
      setOpen(false)
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(task: Task) {
    setTasks((current) =>
      current.map((item) => (item.id === task.id ? { ...item, status: item.status === 'done' ? 'todo' : 'done' } : item)),
    )
    try {
      await api.patch(`/api/tasks/${task.id}`, { status: task.status === 'done' ? 'todo' : 'done' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  async function remove(task: Task) {
    try {
      await api.del(`/api/tasks/${task.id}`)
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('planner.filter.all') },
    { key: 'today', label: t('planner.filter.today') },
    { key: 'week', label: t('planner.filter.week') },
    { key: 'overdue', label: t('planner.filter.overdue') },
    { key: 'done', label: t('planner.filter.done') },
  ]

  if (loading) {
    return (
      <div className="grid h-[50vh] place-items-center">
        <Spinner className="h-7 w-7 text-green-500" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('planner.title')}</h1>
          <p className="mt-1 text-sm text-navy-400">{t('planner.sub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => openNewEvent()} className="btn-ghost">
            <CalendarDays size={16} /> {t('cal.new')}
          </button>
          <button onClick={openCreate} className="btn-primary">
            <Plus size={17} /> {t('planner.new')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(20,44,69,0.06)] dark:bg-white/5">
          {(['calendar', 'tasks'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setView(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                view === key
                  ? 'bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950'
                  : 'text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white'
              }`}
            >
              {key === 'calendar' ? <CalendarDays size={14} /> : <ListChecks size={14} />}
              {t(`planner.view.${key}`)}
            </button>
          ))}
        </div>

        {view === 'calendar' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(20,44,69,0.06)] dark:bg-white/5">
              {(['week', 'day'] as const).map((key) => (
                <button
                  key={key}
                  onClick={() => setCalMode(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    calMode === key
                      ? 'bg-navy-100 text-navy-900 dark:bg-white/15 dark:text-white'
                      : 'text-navy-400 hover:text-navy-700 dark:text-navy-400 dark:hover:text-white'
                  }`}
                >
                  {t(`cal.${key}`)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => shift(-1)}
                className="grid h-8 w-8 place-items-center rounded-full border border-navy-100 bg-white text-navy-500 transition hover:border-navy-200 hover:text-navy-900 dark:border-white/10 dark:bg-white/5 dark:text-navy-300 dark:hover:text-white"
                aria-label={t('common.back')}
              >
                <ChevronLeft size={15} className="rtl:rotate-180" />
              </button>
              <button
                onClick={() => setAnchor(new Date())}
                className="rounded-full border border-navy-100 bg-white px-3 py-1.5 text-xs font-semibold text-navy-600 transition hover:border-navy-200 dark:border-white/10 dark:bg-white/5 dark:text-navy-200"
              >
                {t('cal.today')}
              </button>
              <button
                onClick={() => shift(1)}
                className="grid h-8 w-8 place-items-center rounded-full border border-navy-100 bg-white text-navy-500 transition hover:border-navy-200 hover:text-navy-900 dark:border-white/10 dark:bg-white/5 dark:text-navy-300 dark:hover:text-white"
                aria-label={t('common.next')}
              >
                <ChevronRight size={15} className="rtl:rotate-180" />
              </button>
            </div>
          </div>
        )}
      </div>

      {view === 'calendar' && (
        <Card className="p-3">
          {events.length === 0 && (
            <p className="px-1 pb-2 text-xs text-navy-400">{t('cal.emptySub')}</p>
          )}
          <CalendarGrid
            anchor={anchor}
            mode={calMode}
            events={events}
            lang={lang}
            onPickSlot={(start) => openNewEvent(start)}
            onPickEvent={openEventEdit}
          />
          <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-navy-400">
            <Clock size={11} /> {t('cal.hint')}
          </p>
        </Card>
      )}

      {view === 'tasks' && (<>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {week.map((day) => {
          const active = selectedDay === day.iso
          return (
            <button
              key={day.iso}
              onClick={() => setSelectedDay(active ? null : day.iso)}
              className={`rounded-2xl border p-3 text-center transition ${
                active
                  ? 'border-navy-900 bg-navy-900 text-white dark:border-green-500 dark:bg-green-500 dark:text-navy-950'
                  : 'border-navy-100 bg-white text-navy-600 hover:border-navy-200 dark:border-white/10 dark:bg-navy-900 dark:text-navy-200'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase opacity-70">{day.label}</p>
              <p className="mt-1 text-lg font-extrabold">{Number(day.iso.slice(-2))}</p>
              <p className="text-[11px] opacity-70">
                {day.count > 0 ? `${day.count}` : '·'}
              </p>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => {
              setFilter(key)
              setSelectedDay(null)
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === key && !selectedDay
                ? 'bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950'
                : 'bg-white text-navy-500 hover:bg-navy-50 dark:bg-white/5 dark:text-navy-300'
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ms-auto text-xs text-navy-400">{t('planner.count', { count: filtered.length })}</span>
      </div>

      <Card className="p-3">
        {filtered.length === 0 ? (
          <EmptyState
            title={t('planner.empty')}
            subtitle={t('planner.emptySub')}
            action={
              <button onClick={openCreate} className="btn-accent mt-2">
                <Plus size={16} /> {t('planner.new')}
              </button>
            }
          />
        ) : (
          <ul className="divide-y divide-navy-100 dark:divide-white/8">
            {filtered.map((task) => {
              const due = dueLabel(task.due_at, lang)
              const goal = goals.find((g) => g.id === task.goal_id)
              return (
                <li key={task.id} className="group flex items-start gap-3 px-2 py-3">
                  <button
                    onClick={() => void toggle(task)}
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition ${
                      task.status === 'done'
                        ? 'border-green-500 bg-green-500 text-white'
                        : 'border-navy-200 text-transparent hover:border-green-500 dark:border-white/20'
                    }`}
                    aria-label={t('planner.status.done')}
                  >
                    <Check size={12} strokeWidth={3} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        task.status === 'done'
                          ? 'text-navy-300 line-through dark:text-navy-500'
                          : 'text-navy-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      {task.due_at && (
                        <span className={due.tone === 'late' ? 'font-semibold text-rose-500' : 'text-navy-400'}>
                          {due.text} · {timeLabel(task.due_at, lang)}
                        </span>
                      )}
                      {task.category && (
                        <span className="chip bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300">
                          {t(`cat.${task.category}`, { defaultValue: task.category })}
                        </span>
                      )}
                      <span
                        className={`chip ${
                          task.priority === 'high'
                            ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300'
                            : task.priority === 'medium'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                              : 'bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300'
                        }`}
                      >
                        {t(`planner.priority.${task.priority}`)}
                      </span>
                      {goal && (
                        <span className="chip bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300">
                          {goal.title}
                        </span>
                      )}
                      {task.status === 'in_progress' && (
                        <span className="chip bg-navy-900 text-white dark:bg-white/15">
                          {t('planner.status.in_progress')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      onClick={() => openEdit(task)}
                      className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-50 hover:text-navy-700 dark:hover:bg-white/10"
                      aria-label={t('common.edit')}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => void remove(task)}
                      className="rounded-lg p-1.5 text-navy-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      </>)}

      <Modal
        open={open}
        title={editing ? t('planner.editTitle') : t('planner.new')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)} type="button">
              {t('common.cancel')}
            </button>
            <button className="btn-primary" form="task-form" type="submit" disabled={busy}>
              {busy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="task-form" onSubmit={submit} className="space-y-4">
          <Field label={t('planner.taskTitle')}>
            <input
              required
              className="input"
              placeholder={t('planner.titlePlaceholder')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label={t('planner.description')}>
            <textarea
              className="input min-h-[72px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('planner.priority')}>
              <select
                className="input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Task['priority'] })}
              >
                {(['low', 'medium', 'high'] as const).map((p) => (
                  <option key={p} value={p}>
                    {t(`planner.priority.${p}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('planner.status')}>
              <select
                className="input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Task['status'] })}
              >
                {(['todo', 'in_progress', 'done'] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`planner.status.${s}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('planner.due')}>
              <input
                type="datetime-local"
                className="input"
                value={form.due}
                onChange={(e) => setForm({ ...form, due: e.target.value })}
              />
            </Field>
            <Field label={t('planner.category')}>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`cat.${c}`, { defaultValue: c })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('planner.estimate')}>
              <input
                type="number"
                min={0}
                max={1440}
                className="input"
                value={form.estimated_minutes}
                onChange={(e) => setForm({ ...form, estimated_minutes: e.target.value })}
              />
            </Field>
            <Field label={t('planner.goal')}>
              <select
                className="input"
                value={form.goal_id}
                onChange={(e) => setForm({ ...form, goal_id: e.target.value })}
              >
                <option value="">{t('common.none')}</option>
                {goals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </form>
      </Modal>

      <Modal
        open={eventOpen}
        title={editingEvent ? t('cal.edit') : t('cal.new')}
        onClose={() => setEventOpen(false)}
        footer={
          <>
            {editingEvent && (
              <button
                type="button"
                onClick={() => void removeEvent()}
                className="btn-ghost me-auto text-rose-600 dark:text-rose-400"
                disabled={eventBusy}
              >
                <Trash2 size={15} /> {t('common.delete')}
              </button>
            )}
            <button className="btn-ghost" onClick={() => setEventOpen(false)} type="button">
              {t('common.cancel')}
            </button>
            <button className="btn-primary" form="event-form" type="submit" disabled={eventBusy}>
              {eventBusy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="event-form" onSubmit={submitEvent} className="space-y-4">
          {editingEvent && (
            <button
              type="button"
              onClick={() => void toggleDone()}
              disabled={eventBusy}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start text-sm font-semibold transition ${
                editingEvent.done_at
                  ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300'
                  : 'border-navy-100 text-navy-600 hover:border-navy-200 dark:border-white/10 dark:text-navy-200'
              }`}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-full border-2 ${
                  editingEvent.done_at ? 'border-green-500 bg-green-500 text-white' : 'border-navy-200 text-transparent dark:border-white/20'
                }`}
              >
                <Check size={12} strokeWidth={3} />
              </span>
              {t('cal.markDone')}
            </button>
          )}
          <Field label={t('cal.title')}>
            <input
              required
              className="input"
              placeholder={t('cal.titlePlaceholder')}
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
            />
          </Field>
          <Field label={t('cal.date')}>
            <input
              required
              type="date"
              className="input"
              value={eventForm.date}
              onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-navy-600 dark:text-navy-200">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-navy-200"
              checked={eventForm.all_day}
              onChange={(e) => setEventForm({ ...eventForm, all_day: e.target.checked })}
            />
            {t('cal.allDay')}
          </label>
          {!eventForm.all_day && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('cal.start')}>
                <input
                  type="time"
                  className="input"
                  value={eventForm.start}
                  onChange={(e) => setEventForm({ ...eventForm, start: e.target.value })}
                />
              </Field>
              <Field label={t('cal.end')}>
                <input
                  type="time"
                  className="input"
                  value={eventForm.end}
                  onChange={(e) => setEventForm({ ...eventForm, end: e.target.value })}
                />
              </Field>
            </div>
          )}
          <Field label={t('cal.location')}>
            <input
              className="input"
              value={eventForm.location}
              onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
            />
          </Field>
          <Field label={t('cal.notes')}>
            <textarea
              className="input min-h-[64px]"
              value={eventForm.notes}
              onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
            />
          </Field>
        </form>
      </Modal>
    </div>
  )
}

function useAppLang() {
  const { t } = useTranslation()
  const { lang } = useApp()
  return { t, lang }
}
