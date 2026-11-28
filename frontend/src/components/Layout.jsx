import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, Award, BookOpen, Bot, Flag, GraduationCap, LayoutDashboard, LibraryBig, LogOut, Menu, Settings, ShieldCheck, Tags, Users, X, BarChart3, UserCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../lib/labels'

const NAV = {
  USER: [
    { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
    { to: '/catalog', label: 'Catalogue', icon: LibraryBig },
    { to: '/my-courses', label: 'Mes cours', icon: BookOpen },
    { to: '/certificates', label: 'Certificats', icon: Award },
    { to: '/profile', label: 'Profil', icon: UserCircle },
  ],
  TEACHER: [
    { to: '/teacher', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
    { to: '/teacher/courses', label: 'Mes cours', icon: BookOpen },
    { to: '/profile', label: 'Profil', icon: UserCircle },
  ],
  ADMIN: [
    { to: '/admin', label: 'Vue d’ensemble', icon: BarChart3, end: true },
    { to: '/admin/users', label: 'Utilisateurs', icon: Users },
    { to: '/admin/courses', label: 'Cours', icon: BookOpen },
    { to: '/admin/taxonomy', label: 'Référentiels', icon: Tags },
    { to: '/admin/reports', label: 'Signalements', icon: Flag },
    { to: '/admin/activity', label: 'Activité', icon: Activity },
    { to: '/admin/ai', label: 'Supervision IA', icon: Bot },
    { to: '/profile', label: 'Profil', icon: Settings },
  ],
}

const SPACE = { USER: 'Espace apprenant', TEACHER: 'Espace enseignant', ADMIN: 'Espace administrateur' }

export function Logo({ className = '' }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-secondary-600 text-white"><GraduationCap className="h-5 w-5" /></span>
      <div className="leading-tight">
        <p className="text-lg font-extrabold tracking-tight"><span className="text-primary-600">Learn</span><span className="text-secondary-600">TEA</span></p>
        <p className="text-[9px] font-semibold uppercase tracking-wider text-ink-mute">Apprenez à votre rythme</p>
      </div>
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const items = NAV[user.role] || NAV.USER

  const sidebar = (
    <div className="flex h-full flex-col bg-white px-4 py-5">
      <Logo className="px-2" />
      <p className="mb-2 mt-8 px-3 text-[10px] font-bold uppercase tracking-wider text-ink-mute">{SPACE[user.role]}</p>
      <nav className="flex-1 space-y-1">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-secondary-50 text-secondary-700' : 'text-ink-soft hover:bg-slate-50'}`}>
            <Icon className="h-[18px] w-[18px]" />{label}
          </NavLink>
        ))}
      </nav>
      <button onClick={() => { logout(); navigate('/login') }} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-slate-50">
        <LogOut className="h-[18px] w-[18px]" />Déconnexion
      </button>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="no-print sticky top-0 hidden h-screen border-r border-slate-100 lg:block">{sidebar}</aside>
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 shadow-xl">{sidebar}</aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-1.5 hover:bg-slate-100 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <p className="text-sm text-ink-soft"><span className="font-semibold text-ink">{SPACE[user.role]}</span></p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight">{user.first_name} {user.last_name}</p>
              <p className="text-xs text-ink-mute">{ROLES[user.role]}</p>
            </div>
            <NavLink to="/profile" aria-label="Mon profil">{user.avatar ? <img src={user.avatar} alt="" className="h-9 w-9 rounded-full object-cover" /> : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-100 text-sm font-bold text-secondary-700">
                {(user.first_name?.[0] || '?').toUpperCase()}{(user.last_name?.[0] || '').toUpperCase()}
              </span>)}</NavLink>
            {user.role === 'ADMIN' && <ShieldCheck className="hidden h-5 w-5 text-primary-600 sm:block" />}
          </div>
        </header>
        <main key={location.pathname}><Outlet /></main>
      </div>
    </div>
  )
}
