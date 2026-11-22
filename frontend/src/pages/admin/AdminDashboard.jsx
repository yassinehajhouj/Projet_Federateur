import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import {
  Shield,
  Users,
  BookOpen,
  Layers,
  Cpu,
  Brain,
  FileText,
  Activity,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await api.getAdminOverview();
        setStats(data);
        const ai = await api.getAISettings();
        setAiStatus(ai);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-rose-950 to-slate-950 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Espace d'Administration & Supervision Globale
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Tableau de Bord Administrateur LearnTAE
          </h1>
          <p className="mt-2 text-slate-300 text-sm leading-relaxed">
            Supervisez les utilisateurs, les cours, les ressources pédagogiques et configurez les services d'intelligence artificielle locale (Ollama & RAG).
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/admin/users"
              className="px-4 py-2 rounded-xl bg-white text-rose-900 font-semibold text-xs shadow-sm hover:bg-rose-50 transition-colors flex items-center gap-1.5"
            >
              <Users className="w-4 h-4 text-rose-600" />
              <span>Gérer les Utilisateurs</span>
            </Link>
            <Link
              to="/admin/ai-settings"
              className="px-4 py-2 rounded-xl bg-rose-900/60 border border-rose-500/40 text-white font-semibold text-xs hover:bg-rose-900 transition-colors flex items-center gap-1.5"
            >
              <Cpu className="w-4 h-4 text-rose-300" />
              <span>Configuration IA & Ollama</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards (Specifications 4.3.C) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Utilisateurs</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.total_users || 0}
            </h3>
            <p className="text-[11px] text-slate-400">
              {stats?.students_count} apprenants • {stats?.teachers_count} enseignants
            </p>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Cours Disponibles</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.total_courses || 0}
            </h3>
            <p className="text-[11px] text-slate-400">
              {stats?.total_resources || 0} ressources rattachées
            </p>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Contenus IA Générés</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {(stats?.total_quizzes_generated || 0) + (stats?.total_summaries_generated || 0) + (stats?.total_flashcards_generated || 0)}
            </h3>
            <p className="text-[11px] text-slate-400">
              {stats?.total_quizzes_generated} quiz • {stats?.total_summaries_generated} résumés
            </p>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Serveur IA Ollama</p>
            <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {aiStatus?.status === 'online' ? 'En ligne' : 'Inactif'}
            </h3>
            <p className="text-[11px] text-slate-400 truncate max-w-[120px]">
              Modèle: {aiStatus?.active_model}
            </p>
          </div>
        </div>
      </div>

      {/* Activity Logs & User breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Platform Activities */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
              <Activity className="w-5 h-5 text-rose-600" />
              <span>Activité Globale Récente</span>
            </h3>
            <span className="text-xs text-slate-400">10 dernières actions</span>
          </div>

          <div className="space-y-3">
            {stats?.recent_activities?.map((act) => (
              <div
                key={act.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {act.user_name}
                    </span>
                    <span className="px-2 py-0.2 rounded-full font-semibold text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase">
                      {act.role}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 mt-1">{act.action}</p>
                </div>
                <div className="text-right text-slate-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{act.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Roles Breakdown Card */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">
            Répartition des Comptes
          </h3>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-300 block">
                Apprenants
              </span>
              <span className="text-2xl font-extrabold text-teal-900 dark:text-teal-100 mt-1 block">
                {stats?.students_count || 0}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
              <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 block">
                Enseignants
              </span>
              <span className="text-2xl font-extrabold text-indigo-900 dark:text-indigo-100 mt-1 block">
                {stats?.teachers_count || 0}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 block">
                Administrateurs
              </span>
              <span className="text-2xl font-extrabold text-rose-900 dark:text-rose-100 mt-1 block">
                {stats?.admins_count || 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
