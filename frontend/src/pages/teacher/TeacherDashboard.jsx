import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import {
  GraduationCap,
  Users,
  BookOpen,
  PlusCircle,
  BarChart2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';

export default function TeacherDashboard() {
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await api.getTeacherTracking();
        setTracking(data);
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
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-indigo-700 via-indigo-800 to-slate-900 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
            Espace Pédagogique Enseignant
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Tableau de Bord & Gestion Pédagogique
          </h1>
          <p className="mt-2 text-indigo-100 text-sm leading-relaxed">
            Publiez vos cours, organisez vos ressources par niveau et suivez les résultats de vos apprenants en temps réel.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/teacher/courses"
              className="px-4 py-2 rounded-xl bg-white text-indigo-900 font-semibold text-xs shadow-sm hover:bg-indigo-50 transition-colors flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4 text-indigo-600" />
              <span>Gérer mes Cours</span>
            </Link>
            <Link
              to="/teacher/resources"
              className="px-4 py-2 rounded-xl bg-indigo-900/60 border border-indigo-400/40 text-white font-semibold text-xs hover:bg-indigo-900 transition-colors flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-indigo-300" />
              <span>Ajouter une Ressource</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Mes Cours Publiés</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {tracking?.total_courses || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Apprenants Inscrits</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {tracking?.total_students || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BarChart2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Ressources en Ligne</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {tracking?.total_resources || 0}
            </h3>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Score Moyen Quiz</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {tracking?.average_student_score || 0}%
            </h3>
          </div>
        </div>
      </div>

      {/* Course Performance & Identified Difficulties */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Performance by course */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">
            Performance par Cours
          </h3>
          <div className="space-y-3">
            {tracking?.course_performance?.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between"
              >
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                    {c.subject}
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-1">
                    {c.title}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {c.students_count} apprenants • {c.resources_count} ressources
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Réussite moy.</span>
                  <span className="font-bold text-teal-600 text-sm">
                    {c.average_success}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Difficulties detected */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Difficultés Fréquentes Détectées
          </h3>
          <div className="space-y-3">
            {tracking?.identified_difficulties?.map((d, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 space-y-1"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    {d.topic}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    {d.difficulty_rate}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 italic">
                  💡 Recommandation pédagogique : {d.recommendation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
