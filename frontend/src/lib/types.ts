export type Lang = 'en' | 'ar'

export interface User {
  id: string
  full_name: string
  email: string
  language: Lang
  timezone: string
  currency: string
  created_at: string
}

export type Priority = 'low' | 'medium' | 'high'
export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface Task {
  id: string
  title: string
  description: string | null
  priority: Priority
  status: TaskStatus
  category: string | null
  due_at: string | null
  estimated_minutes: number | null
  goal_id: string | null
  created_at: string
  completed_at: string | null
}

export type TxType = 'income' | 'expense'

export interface Transaction {
  id: string
  type: TxType
  category: string
  amount: number
  currency: string
  transaction_date: string
  description: string | null
  created_at: string
}

export interface Budget {
  id: string
  category: string
  limit_amount: number
  currency: string
  period: 'monthly' | 'weekly'
}

export interface HabitLog {
  id: string
  log_date: string
  completed: boolean
}

export interface Habit {
  id: string
  name: string
  frequency: 'daily' | 'weekly'
  target_per_week: number
  color: string
  is_active: boolean
  created_at: string
  logs: HabitLog[]
}

export interface Milestone {
  id: string
  title: string
  due_date: string | null
  is_done: boolean
  position: number
}

export interface Goal {
  id: string
  title: string
  description: string | null
  target_date: string | null
  progress: number
  status: 'active' | 'completed' | 'paused' | 'archived'
  created_at: string
  milestones: Milestone[]
  task_count: number
  tasks_done: number
}

export interface RankedTask {
  task_id: string
  title: string
  score: number
  parts: Record<string, number>
  urgency: string
  priority: Priority
  due_at: string | null
}

export interface Snapshot {
  generated_at: string
  today: string
  weekday: number
  user: { full_name: string; currency: string; language: Lang; timezone: string }
  tasks: {
    open: number
    overdue: number
    due_today: number
    due_this_week: number
    done_today: number
    done_this_week: number
    completion_rate_7d: number | null
    high_priority_open: number
    ranked: RankedTask[]
    today_titles: string[]
    overdue_titles: string[]
  }
  finance: {
    month: string
    month_income: number
    month_expense: number
    month_net: number
    series: { month: string; income: number; expense: number; net: number; savings_rate: number | null }[]
    categories: { category: string; amount: number; share: number }[]
    movers: { category: string; previous: number; current: number; change: number; change_pct: number | null }[]
    budgets: {
      id: string
      category: string
      limit: number
      spent: number
      remaining: number
      used_pct: number
      projected: number
      over_budget: boolean
      will_exceed: boolean
      days_left: number
    }[]
    forecast: {
      available: boolean
      reason?: string
      predicted_expense?: number
      model?: string
      model_mae?: number
      baseline_mae?: number
      slope_per_month?: number
      trend?: 'up' | 'down' | 'flat'
      trained_on_months?: number
    }
    anomalies: { category: string; current: number; average: number; z_score: number }[]
  }
  habits: {
    habits: {
      habit_id: string
      name: string
      frequency: string
      target_per_week: number
      color: string
      done_today: boolean
      completion_rate_30d: number
      current_streak: number
      best_streak: number
      this_week: number
      week_target_met: boolean
      best_weekday: number | null
      total_logs: number
    }[]
    average_rate: number | null
    done_today: number
    total_today: number
    weakest: string | null
  }
  goals: {
    goal_id: string
    title: string
    progress: number
    status: string
    target_date: string | null
    days_left: number | null
    pace_per_week: number
    projected_finish: string | null
    on_track: boolean | null
    milestones_done: number
    milestones_total: number
  }[]
}

export interface ChatResponse {
  conversation_id: string
  reply: string
  used: string[]
  suggestions: string[]
}

export interface Conversation {
  id: string
  title: string
  created_at: string
  messages: { id: string; role: 'user' | 'assistant'; content: string; created_at: string }[]
}

export interface Event {
  id: string
  title: string
  starts_at: string
  ends_at: string
  all_day: boolean
  location: string | null
  notes: string | null
  task_id: string | null
  done_at: string | null
  created_at: string
}

export interface NotificationItem {
  id: string
  kind: 'block_missed' | 'habit_missed' | 'deadline_soon' | 'weekly_review'
  title: string
  body: string | null
  link: string
  created_at: string
  read_at: string | null
}
