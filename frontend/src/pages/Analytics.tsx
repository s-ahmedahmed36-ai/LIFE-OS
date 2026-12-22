import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { CHART, ChartTooltip, moneyTick, tickStyle } from '../components/charts'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import type { Snapshot } from '../lib/types'
import { money, monthLabel, pct } from '../lib/format'
import { Card, EmptyState, SectionTitle, Spinner, Stat } from '../components/ui'

export default function Analytics() {
  const { t } = useTranslation()
  const { user, lang } = useApp()
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)

  useEffect(() => {
    void api.get<Snapshot>('/api/analytics/overview').then(setSnapshot)
  }, [])

  if (!snapshot) {
    return (
      <div className="grid h-[50vh] place-items-center">
        <Spinner className="h-7 w-7 text-green-500" />
      </div>
    )
  }

  const currency = user?.currency ?? snapshot.user.currency
  const series = snapshot.finance.series.map((m) => ({ ...m, label: monthLabel(m.month, lang) }))
  const savings = snapshot.finance.month_income
    ? Math.round((snapshot.finance.month_net / snapshot.finance.month_income) * 100)
    : null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">{t('analytics.title')}</h1>
        <p className="mt-1 text-sm text-navy-400">{t('analytics.sub')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t('analytics.completion')} value={pct(snapshot.tasks.completion_rate_7d)} hint={t('analytics.completionSub')} tone="green" />
        <Stat label={t('analytics.savings')} value={pct(savings)} hint={t('analytics.savingsSub')} />
        <Stat label={t('analytics.habitScore')} value={pct(snapshot.habits.average_rate)} hint={t('analytics.habitScoreSub')} />
        <Stat
          label={t('analytics.forecast')}
          value={snapshot.finance.forecast.available ? money(snapshot.finance.forecast.predicted_expense ?? 0, currency, lang, true) : '—'}
          hint={snapshot.finance.forecast.available ? t('finance.forecastSub') : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title={t('finance.trend')} subtitle={`${t('analytics.month')} · ${currency}`} />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <defs>
                  <linearGradient id="inc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#142C45" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#142C45" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2B9B83" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2B9B83" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 6" stroke="currentColor" className="text-navy-900/[0.08] dark:text-white/[0.08]" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tickStyle} dy={6} />
                <YAxis tickLine={false} axisLine={false} width={52} tick={tickStyle} tickFormatter={moneyTick(currency, lang)} />
                <Tooltip
                  cursor={{ stroke: CHART.green, strokeWidth: 1, strokeDasharray: '3 3' }}
                  content={<ChartTooltip currency={currency} lang={lang} />}
                />
                <Area animationDuration={CHART.animation} type="monotone" dataKey="income" stroke={CHART.navy} strokeWidth={1.75} strokeDasharray="5 4" fill="none" />
                <Area animationDuration={CHART.animation} type="monotone" dataKey="expense" stroke={CHART.green} strokeWidth={2.5} fill="url(#exp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionTitle title={t('analytics.movers')} />
          {snapshot.finance.movers.length === 0 ? (
            <EmptyState title={t('dash.emptyMoney')} />
          ) : (
            <ul className="space-y-3">
              {snapshot.finance.movers.map((mover) => (
                <li key={mover.category} className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-navy-900 dark:text-white">
                      {t(`cat.${mover.category}`, { defaultValue: mover.category })}
                    </p>
                    <p className="text-[11px] text-navy-400">{money(mover.current, currency, lang)}</p>
                  </div>
                  <span className={`flex items-center gap-1 text-xs font-semibold ${mover.change > 0 ? 'text-rose-500' : 'text-green-600 dark:text-green-400'}`}>
                    {mover.change > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                    {mover.change > 0 ? '+' : ''}
                    {money(mover.change, currency, lang, true)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title={t('analytics.anomalies')} />
          {snapshot.finance.anomalies.length === 0 ? (
            <EmptyState title={t('analytics.noAnomalies')} />
          ) : (
            <ul className="space-y-3">
              {snapshot.finance.anomalies.map((anomaly) => (
                <li key={anomaly.category} className="rounded-xl bg-amber-50/60 p-3 dark:bg-amber-500/5">
                  <p className="text-sm font-semibold text-navy-900 dark:text-white">
                    {t(`cat.${anomaly.category}`, { defaultValue: anomaly.category })}
                  </p>
                  <p className="mt-1 text-xs text-navy-500 dark:text-navy-300">
                    {money(anomaly.current, currency, lang)} · {money(anomaly.average, currency, lang)} · z {anomaly.z_score}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle title={t('analytics.forecast')} subtitle={t('finance.forecastSub')} />
          {snapshot.finance.forecast.available ? (
            <div className="space-y-3 text-sm text-navy-600 dark:text-navy-300">
              <p className="text-3xl font-extrabold text-navy-900 dark:text-white">
                {money(snapshot.finance.forecast.predicted_expense ?? 0, currency, lang)}
              </p>
              <p>
                {snapshot.finance.forecast.model === 'linear_regression'
                  ? lang === 'ar'
                    ? 'انحدار خطي على مصاريفك الشهرية.'
                    : 'Linear regression over your monthly spending.'
                  : lang === 'ar'
                    ? 'متوسط آخر ٣ شهور، لأن الانحدار مكنش أدق منه.'
                    : 'Three-month average, because the regression was not more accurate.'}
              </p>
              <p className="text-xs leading-relaxed text-navy-400">
                {lang === 'ar'
                  ? `مبني على ${snapshot.finance.forecast.trained_on_months} شهر من بياناتك.`
                  : `Built from ${snapshot.finance.forecast.trained_on_months} months of your own data.`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-navy-400">{snapshot.finance.forecast.reason}</p>
          )}
        </Card>
      </div>
    </div>
  )
}
