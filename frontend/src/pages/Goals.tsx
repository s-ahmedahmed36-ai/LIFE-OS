import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarClock, Check, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Goal } from '../lib/types'
import { dayLabel } from '../lib/format'
import { Card, EmptyState, Field, Modal, ProgressBar, Spinner } from '../components/ui'

export default function Goals() {
  const { t } = useTranslation()
  const { lang, showToast } = useApp()
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [milestoneDraft, setMilestoneDraft] = useState<Record<string, string>>({})
  const [form, setForm] = useState({ title: '', description: '', target_date: '' })

  const load = useCallback(async () => {
    setGoals(await api.get<Goal[]>('/api/goals'))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  async function create(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.post('/api/goals', {
        title: form.title.trim(),
        description: form.description.trim() || null,
        target_date: form.target_date || null,
      })
      setOpen(false)
      setForm({ title: '', description: '', target_date: '' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function toggleMilestone(goal: Goal, milestoneId: string, done: boolean) {
    try {
      await api.patch(`/api/goals/${goal.id}/milestones/${milestoneId}`, { is_done: !done })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  async function addMilestone(goal: Goal) {
    const title = (milestoneDraft[goal.id] ?? '').trim()
    if (!title) return
    try {
      await api.post(`/api/goals/${goal.id}/milestones`, { title })
      setMilestoneDraft({ ...milestoneDraft, [goal.id]: '' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  async function remove(goal: Goal) {
    try {
      await api.del(`/api/goals/${goal.id}`)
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('goals.title')}</h1>
          <p className="mt-1 text-sm text-navy-400">{t('goals.sub')}</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary">
          <Plus size={17} /> {t('goals.new')}
        </button>
      </div>

      {goals.length === 0 ? (
        <Card>
          <EmptyState
            title={t('goals.empty')}
            subtitle={t('goals.emptySub')}
            action={
              <button onClick={() => setOpen(true)} className="btn-accent mt-2">
                <Plus size={16} /> {t('goals.new')}
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {goals.map((goal) => (
            <Card key={goal.id} className="group">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-navy-900 dark:text-white">{goal.title}</p>
                  {goal.description && <p className="mt-1 text-sm text-navy-400">{goal.description}</p>}
                </div>
                <button
                  onClick={() => void remove(goal)}
                  className="rounded-lg p-1.5 text-navy-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-500"
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <ProgressBar value={goal.progress} tone={goal.status === 'completed' ? 'green' : 'navy'} />
                <span className="shrink-0 text-sm font-bold text-navy-900 dark:text-white">{goal.progress}%</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`chip ${
                    goal.status === 'completed'
                      ? 'bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300'
                      : 'bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300'
                  }`}
                >
                  {t(`goals.status.${goal.status}`)}
                </span>
                {goal.target_date && (
                  <span className="chip bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300">
                    <CalendarClock size={12} /> {dayLabel(goal.target_date, lang)}
                  </span>
                )}
                {goal.task_count > 0 && (
                  <span className="text-navy-400">
                    {t('goals.linkedTasks', { done: goal.tasks_done, total: goal.task_count })}
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-1.5">
                <p className="label">{t('goals.milestones')}</p>
                {goal.milestones.map((milestone) => (
                  <button
                    key={milestone.id}
                    onClick={() => void toggleMilestone(goal, milestone.id, milestone.is_done)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-start transition hover:bg-navy-50 dark:hover:bg-white/5"
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border-2 ${
                        milestone.is_done
                          ? 'border-green-500 bg-green-500 text-white'
                          : 'border-navy-200 text-transparent dark:border-white/20'
                      }`}
                    >
                      <Check size={10} strokeWidth={3} />
                    </span>
                    <span
                      className={`text-sm ${
                        milestone.is_done ? 'text-navy-300 line-through dark:text-navy-500' : 'text-navy-700 dark:text-navy-200'
                      }`}
                    >
                      {milestone.title}
                    </span>
                  </button>
                ))}
                <div className="flex gap-2 pt-1">
                  <input
                    className="input py-1.5 text-sm"
                    placeholder={t('goals.milestonePlaceholder')}
                    value={milestoneDraft[goal.id] ?? ''}
                    onChange={(e) => setMilestoneDraft({ ...milestoneDraft, [goal.id]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void addMilestone(goal)
                      }
                    }}
                  />
                  <button onClick={() => void addMilestone(goal)} className="btn-ghost shrink-0 px-2.5 py-1.5" aria-label={t('goals.addMilestone')}>
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={t('goals.new')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" type="button" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn-primary" type="submit" form="goal-form" disabled={busy}>
              {busy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="goal-form" onSubmit={create} className="space-y-4">
          <Field label={t('goals.name')}>
            <input
              required
              className="input"
              placeholder={t('goals.namePlaceholder')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label={t('goals.description')}>
            <textarea
              className="input min-h-[72px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label={t('goals.targetDate')}>
            <input
              type="date"
              className="input"
              value={form.target_date}
              onChange={(e) => setForm({ ...form, target_date: e.target.value })}
            />
          </Field>
        </form>
      </Modal>
    </div>
  )
}
