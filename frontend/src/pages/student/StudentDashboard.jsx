import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import {
  BookOpen,
  Brain,
  FileText,
  Layers,
  Award,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Calendar,
} from 'lucide-react';

export default function StudentDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const data = await api.getStudentDashboard();
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Welcome Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-teal-600 via-teal-700 to-indigo-700 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-200">
            Espace d'Apprentissage Actif
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Tableau de Bord & Progression
          </h1>
          <p className="mt-2 text-teal-100 text-sm leading-relaxed">
            Suivez vos performances, vos quiz réalisés, vos fiches de révision et découvrez votre programme d'étude personnalisé calculé par l'IA.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/student/quiz"
              className="px-4 py-2 rounded-xl bg-white text-teal-800 font-semibold text-xs shadow-sm hover:bg-teal-50 transition-colors flex items-center gap-1.5"
            >
              <Brain className="w-4 h-4 text-teal-600" />
              <span>Nouveau Quiz IA</span>
            </Link>
            <Link
              to="/student/recommendations"
              className="px-4 py-2 rounded-xl bg-teal-800/60 border border-teal-500/40 text-white font-semibold text-xs hover:bg-teal-800 transition-colors flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-teal-300" />
              <span>Recommandations par Niveau</span>
            </Link>
          </div>
        </div>

        {/* Decorative circle */}
        <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </div>

      {/* KPI 4 Cards (Specifications 4.1.D) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Cours Suivis</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.courses_followed_count || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Quiz Réalisés</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.quizzes_taken_count || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Résumés Générés</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.summaries_generated_count || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Fiches de Révision</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats?.flashcards_generated_count || 0}
            </h3>
          </div>
        </div>
      </div>

      {/* Middle Section: Score Evolution & Strengths/Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Score Evolution Chart */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-teal-600" />
                Évolution des Performances aux Quiz
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Moyenne globale : <span className="font-semibold text-teal-600 dark:text-teal-400">{stats?.average_quiz_score}%</span>
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Derniers tests
            </span>
          </div>

          {stats?.score_evolution?.length > 0 ? (
            <div className="space-y-3">
              {stats.score_evolution.map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.title} ({item.date})
                    </span>
                    <span className="font-bold text-teal-600 dark:text-teal-400">{item.score}%</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        item.score >= 80
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                          : item.score >= 60
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500'
                          : 'bg-gradient-to-r from-rose-500 to-red-500'
                      }`}
                      style={{ width: `${item.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 text-sm">
              Aucun quiz réalisé pour le moment. Générez votre premier quiz IA pour voir votre courbe de progression.
            </div>
          )}
        </div>

        {/* Strengths & Weaknesses (Points forts et difficultés) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" />
            Analyse Pédagogique
          </h3>

          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-2">
                <CheckCircle2 className="w-4 h-4" /> Points Forts
              </p>
              <div className="space-y-2">
                {stats?.strengths?.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-emerald-900 dark:text-emerald-200"
                  >
                    {s}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="w-4 h-4" /> Difficultés & Axes d'Amélioration
              </p>
              <div className="space-y-2">
                {stats?.weaknesses?.map((w, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200"
                  >
                    {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Personalized Study Plan (Programme d'étude personnalisé) */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {stats?.personalized_study_plan?.title || "Programme d'Étude Personnalisé"}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Objectif courant : {stats?.personalized_study_plan?.current_focus}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {stats?.personalized_study_plan?.recommended_steps?.map((step) => (
            <div
              key={step.step}
              className={`p-5 rounded-2xl border transition-all ${
                step.status === 'completed'
                  ? 'bg-teal-50/50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800'
                  : step.status === 'in_progress'
                  ? 'bg-indigo-50/50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 ring-2 ring-indigo-500/20'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="w-7 h-7 rounded-lg bg-teal-600 text-white font-bold text-xs flex items-center justify-center">
                  {step.step}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    step.status === 'completed'
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200'
                      : step.status === 'in_progress'
                      ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {step.status === 'completed'
                    ? 'Validé'
                    : step.status === 'in_progress'
                    ? 'En cours'
                    : 'À venir'}
                </span>
              </div>
              <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-1">
                {step.title}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
