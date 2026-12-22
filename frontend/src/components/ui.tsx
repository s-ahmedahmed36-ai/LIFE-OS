import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card p-6 ${className}`}>{children}</div>
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h2 className="card-title">{title}</h2>
        {subtitle && <p className="mt-1 text-[13px] leading-5 text-navy-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Stat({
  label,
  value,
  hint,
  tone = 'default',
  icon,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'green' | 'amber' | 'rose'
  icon?: ReactNode
}) {
  const tones = {
    default: 'text-navy-900 dark:text-white',
    green: 'text-green-600 dark:text-green-400',
    amber: 'text-amber-600 dark:text-amber-400',
    rose: 'text-rose-600 dark:text-rose-400',
  }
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {icon && <span className="text-navy-300 dark:text-navy-600">{icon}</span>}
      </div>
      <div className={`mt-3 ${tone === 'default' ? 'value-xl' : `value-xl ${tones[tone]}`}`}>{value}</div>
      {hint && <div className="num mt-2 text-[12px] leading-4 text-navy-400">{hint}</div>}
    </div>
  )
}

export function ProgressBar({ value, tone = 'green' }: { value: number; tone?: 'green' | 'navy' | 'amber' | 'rose' }) {
  const colors = {
    green: 'bg-green-500',
    navy: 'bg-navy-900 dark:bg-navy-300',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
  }
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-navy-900/[0.08] dark:bg-white/10">
      <div
        className={`h-full rounded-full transition-all duration-500 ${colors[tone]}`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

export function Ring({ value, size = 64, label }: { value: number; size?: number; label?: string }) {
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-navy-100 dark:stroke-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (clamped / 100) * circumference}
          className="stroke-green-500 transition-all duration-700"
        />
      </svg>
      <span className="absolute text-xs font-bold text-navy-900 dark:text-white">{label ?? `${Math.round(clamped)}%`}</span>
    </div>
  )
}

export function EmptyState({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-navy-900/[0.10] px-6 py-10 text-center dark:border-white/10">
      <p className="text-[13px] font-medium text-navy-600 dark:text-navy-200">{title}</p>
      {subtitle && <p className="max-w-sm text-[13px] leading-5 text-navy-400">{subtitle}</p>}
      {action}
    </div>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="animate-rise max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-[var(--shadow-pop)] sm:max-w-lg sm:rounded-3xl dark:bg-navy-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-50 dark:hover:bg-white/10" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-navy-600 dark:text-navy-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-navy-400">{hint}</span>}
    </label>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />
}

export function StatSkeleton() {
  return (
    <div className="card p-6">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-8 w-28" />
      <Skeleton className="mt-3 h-3 w-20" />
    </div>
  )
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      aria-hidden
    />
  )
}

export function Toast() {
  const { toast } = useApp()
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2">
      <div
        className={`animate-rise rounded-full px-4 py-2 text-sm font-semibold shadow-[var(--shadow-pop)] ${
          toast.tone === 'error' ? 'bg-rose-600 text-white' : 'bg-navy-900 text-white dark:bg-green-500 dark:text-navy-950'
        }`}
      >
        {toast.message}
      </div>
    </div>
  )
}
