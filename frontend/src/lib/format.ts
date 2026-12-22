import type { Lang } from './types'

// ar-EG-u-nu-latn: Arabic text, Latin numerals. Mixing Arabic-Indic digits with
// Latin ones on the same screen reads as a bug, and Egyptian apps use Latin.
const locale = (lang: Lang) => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB')

export function money(amount: number, currency: string, lang: Lang, compact = false): string {
  const value = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat(locale(lang), {
    style: 'currency',
    currency: currency || 'EGP',
    currencyDisplay: 'code', // EGP 6,187 in both languages, never a local symbol
    maximumFractionDigits: compact ? 0 : value % 1 === 0 ? 0 : 2,
    notation: compact && Math.abs(value) >= 10000 ? 'compact' : 'standard',
  }).format(value)
}

export function number(value: number, lang: Lang): string {
  return new Intl.NumberFormat(locale(lang)).format(value)
}

export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${Math.round(value)}%`
}

export function dayLabel(iso: string, lang: Lang): string {
  const date = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso)
  return new Intl.DateTimeFormat(locale(lang), { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

export function longDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function monthLabel(key: string, lang: Lang): string {
  const [year, month] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(locale(lang), { month: 'short' }).format(new Date(year, month - 1, 1))
}

export function timeLabel(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

/** "Today", "Tomorrow", "3 days late" - in the user's language. */
export function dueLabel(iso: string | null, lang: Lang): { text: string; tone: 'none' | 'ok' | 'soon' | 'late' } {
  if (!iso) return { text: lang === 'ar' ? 'بدون موعد' : 'No due date', tone: 'none' }
  const due = new Date(iso)
  const now = new Date()
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86400000)

  if (days < 0) {
    const n = Math.abs(days)
    return {
      text: lang === 'ar' ? `متأخرة ${n} ${n === 1 ? 'يوم' : 'أيام'}` : `${n} day${n === 1 ? '' : 's'} late`,
      tone: 'late',
    }
  }
  if (days === 0) return { text: lang === 'ar' ? 'النهاردة' : 'Today', tone: 'soon' }
  if (days === 1) return { text: lang === 'ar' ? 'بكرة' : 'Tomorrow', tone: 'soon' }
  if (days <= 7) return { text: lang === 'ar' ? `بعد ${days} أيام` : `In ${days} days`, tone: 'ok' }
  return { text: dayLabel(iso, lang), tone: 'ok' }
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
