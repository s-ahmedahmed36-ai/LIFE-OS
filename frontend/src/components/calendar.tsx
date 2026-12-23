import { useEffect, useMemo, useRef } from 'react'
import { Check } from 'lucide-react'

import type { Lang } from '../lib/types'

/**
 * A day / week calendar, drawn by hand.
 *
 * No calendar library: a week is seven columns and a day is one, the hours are
 * rows of a fixed height, and an appointment is a block placed by its start and
 * its length. That keeps the whole thing themeable, RTL-aware and small enough
 * to read in one sitting.
 *
 * Times are laid out in the browser's own zone, which is the zone the user is
 * looking at the screen in. The API stores and returns UTC.
 */
export interface CalEvent {
  id: string
  title: string
  starts_at: string
  ends_at: string
  all_day: boolean
  location: string | null
  done_at?: string | null
}

interface Props {
  anchor: Date
  mode: 'week' | 'day'
  events: CalEvent[]
  lang: Lang
  onPickSlot: (start: Date) => void
  onPickEvent: (event: CalEvent) => void
}

const START_HOUR = 6
const END_HOUR = 23
const ROW = 52
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function startOfWeek(date: Date): Date {
  const copy = new Date(date)
  const offset = (copy.getDay() + 6) % 7 // Monday is the first column
  copy.setDate(copy.getDate() - offset)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

/** Place overlapping appointments side by side instead of on top of each other. */
function layout(list: CalEvent[]) {
  const sorted = [...list].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  )
  const columns: CalEvent[][] = []
  const placed = sorted.map((event) => {
    const start = new Date(event.starts_at).getTime()
    let column = columns.findIndex(
      (entries) => new Date(entries[entries.length - 1].ends_at).getTime() <= start,
    )
    if (column === -1) {
      columns.push([event])
      column = columns.length - 1
    } else {
      columns[column].push(event)
    }
    return { event, column }
  })
  return { placed, total: Math.max(1, columns.length) }
}

export default function CalendarGrid({ anchor, mode, events, lang, onPickSlot, onPickEvent }: Props) {
  const days = useMemo(() => {
    if (mode === 'day') return [new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())]
    const start = startOfWeek(anchor)
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [anchor, mode])

  const scrollRef = useRef<HTMLDivElement | null>(null)

  // Open the calendar at the current hour instead of at six in the morning.
  useEffect(() => {
    const node = scrollRef.current
    if (!node) return
    const now = new Date()
    const offset = (now.getHours() - 1 - START_HOUR) * ROW
    node.scrollTop = Math.max(0, offset)
  }, [anchor, mode])

  const today = dayKey(new Date())
  const weekdayFormat = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' })
  const monthFormat = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short' })
  const hourFormat = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: 'numeric' })

  function hourLabel(hour: number): string {
    const date = new Date()
    date.setHours(hour, 0, 0, 0)
    return hourFormat.format(date)
  }

  function pickSlot(day: Date, event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const offset = event.clientY - rect.top
    const hour = Math.min(END_HOUR - 1, START_HOUR + Math.floor(offset / ROW))
    const minutes = offset % ROW >= ROW / 2 ? 30 : 0
    onPickSlot(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minutes, 0, 0))
  }

  const gridTemplate = `56px repeat(${days.length}, minmax(0, 1fr))`

  return (
    <div className="overflow-x-auto">
      <div className={mode === 'week' ? 'min-w-[700px]' : ''}>
        <div className="grid items-end" style={{ gridTemplateColumns: gridTemplate }}>
          <div />
          {days.map((day) => {
            const key = dayKey(day)
            const isToday = key === today
            return (
              <div key={key} className="px-1 pb-2 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-navy-400">
                  {weekdayFormat.format(day)}
                </p>
                <p
                  className={`mt-0.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-sm font-bold ${
                    isToday
                      ? 'bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950'
                      : 'text-navy-900 dark:text-white'
                  }`}
                >
                  {day.getDate()}
                </p>
                {mode === 'week' && (
                  <p className="text-[10px] text-navy-300 dark:text-navy-500">{monthFormat.format(day)}</p>
                )}
              </div>
            )
          })}
        </div>

        <div ref={scrollRef} className="max-h-[68vh] overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: gridTemplate }}>
          <div className="relative" style={{ height: HOURS.length * ROW }}>
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="absolute end-2 -translate-y-1/2 text-[11px] tabular-nums text-navy-400"
                style={{ top: (hour - START_HOUR) * ROW }}
              >
                {hourLabel(hour)}
              </div>
            ))}
          </div>

          {days.map((day) => {
            const key = dayKey(day)
            const dayEvents = events.filter((event) => dayKey(new Date(event.starts_at)) === key)
            const allDay = dayEvents.filter((event) => event.all_day)
            const { placed, total } = layout(dayEvents.filter((event) => !event.all_day))
            const isToday = key === today
            const now = new Date()
            const showNow = isToday && now.getHours() >= START_HOUR && now.getHours() < END_HOUR
            const nowTop = (now.getHours() - START_HOUR) * ROW + (now.getMinutes() / 60) * ROW

            return (
              <div
                key={key}
                onClick={(event) => pickSlot(day, event)}
                className="relative border-s border-navy-100 transition-colors first-of-type:border-s-0 hover:bg-navy-50/40 dark:border-white/8 dark:hover:bg-white/[0.03]"
                style={{ height: HOURS.length * ROW }}
              >
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="pointer-events-none absolute inset-x-0 border-t border-navy-100/80 dark:border-white/[0.06]"
                    style={{ top: (hour - START_HOUR) * ROW }}
                  />
                ))}

                {allDay.length > 0 && (
                  <div className="absolute inset-x-1 top-1 z-10 flex flex-col gap-1">
                    {allDay.map((event) => (
                      <button
                        key={event.id}
                        onClick={(click) => {
                          click.stopPropagation()
                          onPickEvent(event)
                        }}
                        className="truncate rounded-md bg-green-50 px-1.5 py-1 text-start text-[11px] font-semibold text-green-700 dark:bg-green-500/15 dark:text-green-300"
                      >
                        {event.title}
                      </button>
                    ))}
                  </div>
                )}

                {placed.map(({ event, column }) => {
                  const start = new Date(event.starts_at)
                  const end = new Date(event.ends_at)
                  const top = (start.getHours() - START_HOUR) * ROW + (start.getMinutes() / 60) * ROW
                  const minutes = Math.max(30, (end.getTime() - start.getTime()) / 60000)
                  const height = Math.max(24, (minutes / 60) * ROW)
                  const width = 100 / total
                  return (
                    <button
                      key={event.id}
                      onClick={(click) => {
                        click.stopPropagation()
                        onPickEvent(event)
                      }}
                      className={`absolute z-10 overflow-hidden rounded-lg border-s-[3px] px-1.5 py-1 text-start text-[11px] leading-tight shadow-[0_1px_2px_rgba(20,44,69,0.08)] transition ${
                        event.done_at
                          ? 'border-navy-300 bg-navy-50/80 opacity-70 hover:opacity-90 dark:bg-white/[0.06]'
                          : 'border-green-500 bg-green-50/90 hover:bg-green-100 dark:bg-green-500/15 dark:hover:bg-green-500/25'
                      }`}
                      style={{
                        top,
                        height,
                        insetInlineStart: `calc(${column * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                      }}
                    >
                      <span className="flex items-center gap-1">
                        {event.done_at && <Check size={10} strokeWidth={3} className="shrink-0 text-navy-500" />}
                        <span className={`truncate font-semibold text-navy-900 dark:text-white ${event.done_at ? 'line-through' : ''}`}>
                          {event.title}
                        </span>
                      </span>
                      {height > 34 && (
                        <span className="mt-0.5 block truncate text-[10px] text-navy-500 dark:text-navy-300">
                          {start.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {event.location ? ` · ${event.location}` : ''}
                        </span>
                      )}
                    </button>
                  )
                })}

                {showNow && (
                  <div className="pointer-events-none absolute inset-x-0 z-20" style={{ top: nowTop }}>
                    <div className="relative h-px bg-rose-500">
                      <span className="absolute -top-[3px] start-0 h-1.5 w-1.5 rounded-full bg-rose-500" />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        </div>
      </div>
    </div>
  )
}
