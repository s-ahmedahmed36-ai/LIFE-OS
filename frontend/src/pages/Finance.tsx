import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { CHART, ChartTooltip, moneyTick, tickStyle } from '../components/charts'
import { ArrowDownLeft, ArrowUpRight, Plus, Trash2, TrendingUp } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Budget, Snapshot, Transaction } from '../lib/types'
import { dayLabel, money, monthLabel, pct, toISODate } from '../lib/format'
import { Card, EmptyState, Field, Modal, ProgressBar, SectionTitle, Skeleton, Spinner, Stat, StatSkeleton } from '../components/ui'

const CATEGORIES = ['food', 'transport', 'study', 'subscriptions', 'health', 'fun', 'rent', 'bills', 'other']
const INCOME_CATEGORIES = ['salary', 'other']
// One hue, ordered by weight: colour carries no meaning here, the order does.
const COLORS = ['#142C45', '#223A52', '#2F4C68', '#476582', '#6D8AA8', '#9FB6CC', '#C9D8E6']

export default function Finance() {
  const { t } = useTranslation()
  const { user, lang, showToast } = useApp()
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const [txOpen, setTxOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new') === 'transaction') {
      setTxOpen(true)
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [txForm, setTxForm] = useState({
    type: 'expense' as 'expense' | 'income',
    amount: '',
    category: 'food',
    date: toISODate(new Date()),
    description: '',
  })
  const [budgetForm, setBudgetForm] = useState({ category: 'food', limit_amount: '' })

  const load = useCallback(async () => {
    const [overview, txList, budgetList] = await Promise.all([
      api.get<Snapshot>('/api/analytics/overview'),
      api.get<Transaction[]>('/api/transactions'),
      api.get<Budget[]>('/api/budgets'),
    ])
    setSnapshot(overview)
    setTransactions(txList)
    setBudgets(budgetList)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load().catch(() => setLoading(false))
  }, [load])

  async function addTransaction(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.post('/api/transactions', {
        type: txForm.type,
        amount: Number(txForm.amount),
        category: txForm.category,
        currency: user?.currency ?? 'EGP',
        transaction_date: txForm.date,
        description: txForm.description.trim() || null,
      })
      setTxOpen(false)
      setTxForm({ type: 'expense', amount: '', category: 'food', date: toISODate(new Date()), description: '' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function addBudget(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.post('/api/budgets', {
        category: budgetForm.category,
        limit_amount: Number(budgetForm.limit_amount),
        currency: user?.currency ?? 'EGP',
        period: 'monthly',
      })
      setBudgetOpen(false)
      setBudgetForm({ category: 'food', limit_amount: '' })
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function removeTransaction(id: string) {
    try {
      await api.del(`/api/transactions/${id}`)
      await load()
    } catch {
      showToast(t('common.error'), 'error')
    }
  }

  if (loading || !snapshot) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-52" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="card p-6 lg:col-span-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-6 h-48 w-full" />
          </div>
          <div className="card p-6">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-6 h-32 w-full" />
          </div>
        </div>
      </div>
    )
  }

  const currency = user?.currency ?? snapshot.user.currency
  const forecast = snapshot.finance.forecast
  const series = snapshot.finance.series.map((m) => ({ ...m, label: monthLabel(m.month, lang) }))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{t('finance.title')}</h1>
          <p className="mt-1.5 text-[13px] text-navy-400">{t('finance.sub')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setBudgetOpen(true)} className="btn-ghost">
            <Plus size={16} /> {t('finance.addBudget')}
          </button>
          <button onClick={() => setTxOpen(true)} className="btn-primary">
            <Plus size={16} /> {t('finance.add')}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t('finance.income')} value={money(snapshot.finance.month_income, currency, lang)} icon={<ArrowDownLeft size={16} />} tone="green" />
        <Stat label={t('finance.expense')} value={money(snapshot.finance.month_expense, currency, lang)} icon={<ArrowUpRight size={16} />} tone="rose" />
        <Stat label={t('finance.net')} value={money(snapshot.finance.month_net, currency, lang)} icon={<TrendingUp size={16} />} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title={t('finance.trend')} subtitle={`${t('analytics.month')} · ${currency}`} />
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={3} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 6" stroke="currentColor" className="text-navy-900/[0.08] dark:text-white/[0.08]" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tickStyle} dy={6} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={tickStyle} tickFormatter={moneyTick(currency, lang)} />
                <Tooltip
                  cursor={{ fill: 'rgba(20,44,69,0.04)' }}
                  content={<ChartTooltip currency={currency} lang={lang} labels={{ income: t('finance.income'), expense: t('finance.expense') }} />}
                />
                <Bar dataKey="income" fill={CHART.navy} radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={CHART.animation} />
                <Bar dataKey="expense" fill={CHART.green} radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={CHART.animation} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionTitle title={t('finance.categories')} />
          {snapshot.finance.categories.length === 0 ? (
            <EmptyState title={t('finance.empty')} />
          ) : (
            <>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={snapshot.finance.categories}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={54}
                      outerRadius={76}
                      paddingAngle={2}
                      cornerRadius={3}
                      stroke="none"
                      animationDuration={CHART.animation}
                    >
                      {snapshot.finance.categories.map((entry, index) => (
                        <Cell key={entry.category} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={
                        <ChartTooltip
                          currency={currency}
                          lang={lang}
                          labels={Object.fromEntries(
                            snapshot.finance.categories.map((c) => [c.category, t(`cat.${c.category}`, { defaultValue: c.category })]),
                          )}
                        />
                      }
                    />
                    <text x="50%" y="47%" textAnchor="middle" className="fill-navy-400 text-[10px]">
                      {t('finance.expense')}
                    </text>
                    <text x="50%" y="57%" textAnchor="middle" className="fill-navy-900 text-[13px] font-semibold dark:fill-white">
                      {money(snapshot.finance.month_expense, currency, lang, true)}
                    </text>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1.5">
                {snapshot.finance.categories.slice(0, 5).map((cat, index) => (
                  <li key={cat.category} className="flex items-center gap-2 text-xs">
                    <span className="h-2 w-2 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
                    <span className="flex-1 text-navy-600 dark:text-navy-300">{t(`cat.${cat.category}`, { defaultValue: cat.category })}</span>
                    <span className="font-semibold text-navy-900 dark:text-white">{pct(cat.share)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title={t('finance.budgets')} subtitle={t('finance.budgetSub')} />
          {snapshot.finance.budgets.length === 0 ? (
            <EmptyState title={t('finance.budgets')} subtitle={t('finance.emptySub')} />
          ) : (
            <ul className="space-y-4">
              {snapshot.finance.budgets.map((budget) => (
                <li key={budget.id}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-navy-900 dark:text-white">
                      {t(`cat.${budget.category}`, { defaultValue: budget.category })}
                    </span>
                    <span className="text-xs text-navy-400">
                      {money(budget.spent, currency, lang)} / {money(budget.limit, currency, lang)}
                    </span>
                  </div>
                  <ProgressBar
                    value={budget.used_pct}
                    tone={budget.over_budget ? 'rose' : budget.will_exceed ? 'amber' : 'green'}
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] text-navy-400">
                    <span>{budget.over_budget ? t('finance.over') : budget.will_exceed ? t('finance.willExceed') : t('finance.onTrack')}</span>
                    <span>
                      {budget.over_budget
                        ? `${t('finance.overBy')} ${money(Math.abs(budget.remaining), currency, lang)}`
                        : `${t('finance.left')}: ${money(budget.remaining, currency, lang)}`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle title={t('finance.forecast')} subtitle={t('finance.forecastSub')} />
          {forecast.available ? (
            <div className="space-y-3">
              <p className="text-3xl font-extrabold text-navy-900 dark:text-white">
                {money(forecast.predicted_expense ?? 0, currency, lang)}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span className="chip bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300">
                  {forecast.model === 'linear_regression' ? 'Regression' : '3-month average'}
                </span>
                <span className="chip bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300">
                  {forecast.trend === 'up' ? '↑' : forecast.trend === 'down' ? '↓' : '→'} {forecast.trend}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-navy-500 dark:text-navy-300">
                {forecast.model === 'linear_regression'
                  ? lang === 'ar'
                    ? 'محسوب بانحدار خطي على مصاريفك الشهرية، بعد اختباره على شهر مش داخل التدريب.'
                    : 'Projected with a linear fit on your monthly spending, checked against a month held out of training.'
                  : lang === 'ar'
                    ? 'محسوب بمتوسط آخر ٣ شهور، لأن الانحدار مكنش أدق منه على بياناتك.'
                    : 'Projected from your last three months, because a fitted trend was less accurate on your data.'}
              </p>
            </div>
          ) : (
            <p className="text-sm text-navy-400">{forecast.reason}</p>
          )}
        </Card>
      </div>

      <Card>
        <SectionTitle title={t('finance.transactions')} />
        {transactions.length === 0 ? (
          <EmptyState title={t('finance.empty')} subtitle={t('finance.emptySub')} />
        ) : (
          <ul className="divide-y divide-navy-100 dark:divide-white/8">
            {transactions.slice(0, 25).map((tx) => (
              <li key={tx.id} className="group flex items-center gap-3 py-2.5">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full ${
                    tx.type === 'income'
                      ? 'bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-300'
                      : 'bg-navy-50 text-navy-500 dark:bg-white/5 dark:text-navy-300'
                  }`}
                >
                  {tx.type === 'income' ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-navy-900 dark:text-white">
                    {tx.description || t(`cat.${tx.category}`, { defaultValue: tx.category })}
                  </p>
                  <p className="text-[11px] text-navy-400">
                    {dayLabel(tx.transaction_date, lang)} · {t(`cat.${tx.category}`, { defaultValue: tx.category })}
                  </p>
                </div>
                <span
                  className={`text-sm font-bold ${
                    tx.type === 'income' ? 'text-green-600 dark:text-green-400' : 'text-navy-900 dark:text-white'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '−'}
                  {money(tx.amount, tx.currency, lang)}
                </span>
                <button
                  onClick={() => void removeTransaction(tx.id)}
                  className="rounded-lg p-1.5 text-navy-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-500"
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={txOpen}
        title={t('finance.add')}
        onClose={() => setTxOpen(false)}
        footer={
          <>
            <button className="btn-ghost" type="button" onClick={() => setTxOpen(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn-primary" type="submit" form="tx-form" disabled={busy}>
              {busy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="tx-form" onSubmit={addTransaction} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTxForm({ ...txForm, type, category: type === 'income' ? 'salary' : 'food' })}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  txForm.type === type
                    ? 'border-navy-900 bg-navy-900 text-white dark:border-green-500 dark:bg-green-500 dark:text-navy-950'
                    : 'border-navy-200 text-navy-500 dark:border-white/10 dark:text-navy-300'
                }`}
              >
                {t(`finance.${type}`)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('finance.amount')}>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                className="input"
                value={txForm.amount}
                onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
              />
            </Field>
            <Field label={t('finance.date')}>
              <input
                type="date"
                required
                className="input"
                value={txForm.date}
                onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
              />
            </Field>
          </div>
          <Field label={t('finance.category')}>
            <select
              className="input"
              value={txForm.category}
              onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
            >
              {(txForm.type === 'income' ? INCOME_CATEGORIES : CATEGORIES).map((c) => (
                <option key={c} value={c}>
                  {t(`cat.${c}`, { defaultValue: c })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('finance.note')}>
            <input
              className="input"
              value={txForm.description}
              onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={budgetOpen}
        title={t('finance.addBudget')}
        onClose={() => setBudgetOpen(false)}
        footer={
          <>
            <button className="btn-ghost" type="button" onClick={() => setBudgetOpen(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn-primary" type="submit" form="budget-form" disabled={busy}>
              {busy ? <Spinner /> : null} {t('common.save')}
            </button>
          </>
        }
      >
        <form id="budget-form" onSubmit={addBudget} className="space-y-4">
          <Field label={t('finance.category')}>
            <select
              className="input"
              value={budgetForm.category}
              onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`cat.${c}`, { defaultValue: c })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('finance.limit')}>
            <input
              required
              type="number"
              step="0.01"
              min="1"
              className="input"
              value={budgetForm.limit_amount}
              onChange={(e) => setBudgetForm({ ...budgetForm, limit_amount: e.target.value })}
            />
          </Field>
          {budgets.length > 0 && (
            <p className="text-xs text-navy-400">
              {budgets.map((b) => t(`cat.${b.category}`, { defaultValue: b.category })).join(' · ')}
            </p>
          )}
        </form>
      </Modal>
    </div>
  )
}
