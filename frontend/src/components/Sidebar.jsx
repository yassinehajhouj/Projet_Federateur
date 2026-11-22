import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Brain,
  FileText,
  Layers,
  Sparkles,
  BookOpen,
  History,
  User,
  Users,
  Settings,
  PlusCircle,
  GraduationCap,
  FolderOpen,
  BarChart2,
  Cpu,
  ChevronRight,
} from 'lucide-react';

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  if (!user) return null;

  const studentLinks = [
    { to: '/student/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { to: '/student/quiz', label: 'Quiz IA Conversationnel', icon: Brain, badge: 'IA' },
    { to: '/student/summary', label: 'Générateur de Résumés', icon: FileText, badge: 'IA' },
    { to: '/student/flashcards', label: 'Fiches de Révision', icon: Layers, badge: 'IA' },
    { to: '/student/recommendations', label: 'Recommandations Intelligentes', icon: Sparkles },
    { to: '/courses', label: 'Catalogue des Cours', icon: BookOpen },
    { to: '/student/history', label: 'Historique des Activités', icon: History },
    { to: '/profile', label: 'Mon Profil', icon: User },
  ];

  const teacherLinks = [
    { to: '/teacher/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { to: '/teacher/courses', label: 'Gestion des Cours', icon: FolderOpen },
    { to: '/teacher/resources', label: 'Gestion des Ressources', icon: PlusCircle },
    { to: '/teacher/tracking', label: 'Suivi des Apprenants', icon: BarChart2 },
    { to: '/courses', label: 'Explorer la Plateforme', icon: BookOpen },
    { to: '/profile', label: 'Mon Profil', icon: User },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Supervision Générale', icon: LayoutDashboard },
    { to: '/admin/users', label: 'Gestion des Utilisateurs', icon: Users },
    { to: '/admin/courses', label: 'Supervision des Cours & Ressources', icon: FolderOpen },
    { to: '/admin/ai-settings', label: 'Configuration IA & Ollama', icon: Cpu, badge: 'Local' },
    { to: '/profile', label: 'Mon Profil', icon: User },
  ];

  let links = studentLinks;
  if (user.role === 'enseignant') links = teacherLinks;
  if (user.role === 'admin') links = adminLinks;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed lg:sticky top-16 z-40 h-[calc(100vh-4rem)] w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between py-6 px-4 transition-transform duration-300 ease-in-out shrink-0 overflow-y-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-6">
          {/* User info card */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                {user.first_name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {user.first_name} {user.last_name}
                </p>
                <p className="text-xs text-teal-600 dark:text-teal-400 capitalize font-medium">
                  Espace {user.role}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
              Menu Principal
            </p>
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => onClose && onClose()}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                      isActive
                        ? 'bg-gradient-to-r from-teal-500/10 to-indigo-500/10 text-teal-700 dark:text-teal-300 font-semibold border-l-4 border-teal-600 dark:border-teal-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-slate-500 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
                    <span>{link.label}</span>
                  </div>
                  {link.badge && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300 border border-teal-200/50 dark:border-teal-700/50">
                      {link.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer info in sidebar */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Moteur IA Ollama Connecté</span>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-600 mt-1">
            LearnTAE Adaptive Engine v2.0
          </p>
        </div>
      </aside>
    </>
  );
}
