import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  Users,
  Award,
  AlertTriangle,
  TrendingUp,
  Mail,
  Search,
} from 'lucide-react';

export default function StudentTracking() {
  const [tracking, setTracking] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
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

  const filteredStudents = tracking?.enrolled_students?.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.email.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Suivi des Apprenants & Analyse des Performances
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Supervisez l'évolution des étudiants inscrits, leurs scores aux quiz et les difficultés rencontrées.
        </p>
      </div>

      {/* Difficulties alerts */}
      <div className="p-6 rounded-3xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
          <span>Points de vigilance et difficultés identifiées par l'IA :</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {tracking?.identified_difficulties?.map((d, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-amber-800/40 text-xs space-y-1 shadow-sm"
            >
              <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                <span>{d.topic}</span>
                <span className="text-rose-500">{d.difficulty_rate}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 italic">
                {d.recommendation}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>Apprenants Inscrits ({tracking?.enrolled_students?.length || 0})</span>
          </h3>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher par nom ou e-mail..."
              className="pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider font-semibold">
                <th className="pb-3">Apprenant</th>
                <th className="pb-3">Quiz Réalisés</th>
                <th className="pb-3">Moyenne Quiz</th>
                <th className="pb-3">Statut Pédagogique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs">
                          {st.name[0]?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {st.name}
                          </p>
                          <p className="text-slate-400 text-[11px]">{st.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 font-semibold text-slate-700 dark:text-slate-300">
                      {st.quizzes_count} quiz
                    </td>
                    <td className="py-4 font-bold text-teal-600 dark:text-teal-400">
                      {st.avg_score}%
                    </td>
                    <td className="py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full font-semibold text-[11px] ${
                          st.status === 'En progression'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {st.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    Aucun apprenant trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
