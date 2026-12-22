import type { ReactNode } from 'react'

import { money } from '../lib/format'
import type { Lang } from '../lib/types'

/**
 * Shared chart furniture.
 *
 * Every chart in the app reads from here so axes, ticks, tooltips and motion
 * feel like one product instead of four library defaults: same tick size, same
 * money formatting, same quiet card, same short animation.
 */

export const CHART = {
  navy: '#142C45',
  steel: '#9FB6CC',
  green: '#2B9B83',
  rose: '#D9546B',
  amber: '#E0A33C',
  grid: 'rgba(20, 44, 69, 0.08)',
  gridDark: 'rgba(255, 255, 255, 0.08)',
  tick: '#7C93AA',
  animation: 550,
} as const

export const COLORS = [CHART.green, CHART.navy, '#5FA8C7', '#8A93C9', CHART.amber, '#B79CC9', CHART.rose, CHART.steel]

type TooltipProps = {
  active?: boolean
  payload?: Array<{ dataKey?: string | number; name?: string; value?: number | string; color?: string; fill?: string }>
  label?: ReactNode
  currency: string
  lang: Lang
  labels?: Record<string, string>
  format?: (value: number) => string
}

/** One tooltip for every chart: label, coloured dot, name, right-aligned value. */
export function ChartTooltip({ active, payload, label, currency, lang, labels, format }: TooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="pointer-events-none rounded-xl border border-navy-900/10 bg-white/95 px-3 py-2 text-xs shadow-[0_12px_28px_-18px_rgba(20,44,69,0.55)] backdrop-blur dark:border-white/10 dark:bg-navy-950/95">
      {label !== undefined && label !== '' && (
        <div className="mb-1.5 font-medium text-navy-500 dark:text-navy-300">{label}</div>
      )}
      <div className="space-y-1">
        {payload.map((entry) => {
          const key = String(entry.dataKey ?? entry.name ?? '')
          const value = Number(entry.value ?? 0)
          return (
            <div key={key} className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: entry.color ?? entry.fill ?? CHART.navy }}
              />
              <span className="text-navy-600 dark:text-navy-200">{labels?.[key] ?? entry.name ?? key}</span>
              <span className="num ml-auto pl-4 font-semibold text-navy-900 dark:text-white">
                {format ? format(value) : money(value, currency, lang)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Axis tick styling, shared so no chart drifts. */
export const tickStyle = { fontSize: 11, fill: CHART.tick }

/**
 * Axis ticks carry the number only: the currency lives in the card's subtitle.
 * Printing "EGP 6,000" on every tick is what makes default chart screenshots
 * unreadable, and it clips inside a narrow axis.
 */
export function moneyTick(_currency: string, lang: Lang) {
  const formatter = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { maximumFractionDigits: 1 })
  return (value: number) => {
    const v = Number(value)
    const abs = Math.abs(v)
    if (abs >= 1_000_000) return `${formatter.format(v / 1_000_000)}M`
    if (abs >= 1_000) return `${formatter.format(v / 1_000)}k`
    return formatter.format(v)
  }
}
