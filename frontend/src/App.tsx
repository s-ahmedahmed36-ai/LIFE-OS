import { Navigate, Route, Routes } from 'react-router-dom'
import { useApp } from './context/AppContext'
import AppShell from './components/AppShell'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Planner from './pages/Planner'
import Finance from './pages/Finance'
import Habits from './pages/Habits'
import Goals from './pages/Goals'
import Analytics from './pages/Analytics'
import Assistant from './pages/Assistant'
import Settings from './pages/Settings'
import CodeGuide from './pages/CodeGuide'
import { Spinner } from './components/ui'

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-soft dark:bg-navy-950">
      <Spinner className="h-8 w-8 text-green-500" />
    </div>
  )
}

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useApp()
  if (loading) return <Splash />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { user, loading } = useApp()

  return (
    <Routes>
      <Route path="/" element={loading ? <Splash /> : user ? <Navigate to="/app" replace /> : <Landing />} />
      <Route path="/login" element={loading ? <Splash /> : user ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/register" element={loading ? <Splash /> : user ? <Navigate to="/app" replace /> : <Register />} />
      <Route
        path="/app"
        element={
          <Protected>
            <AppShell />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="planner" element={<Planner />} />
        <Route path="finance" element={<Finance />} />
        <Route path="habits" element={<Habits />} />
        <Route path="goals" element={<Goals />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="settings" element={<Settings />} />
        <Route path="code" element={<CodeGuide />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
