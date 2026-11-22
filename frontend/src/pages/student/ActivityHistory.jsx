import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import {
  History,
  Brain,
  FileText,
  Layers,
  Award,
  Calendar,
  ArrowRight,
  Eye,
} from 'lucide-react';

export default function ActivityHistory() {
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    async function fetchHistory() {
      try {
        const data = await api.getStudentHistory();
        setHistory(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, []);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold mb-2">
          <History className="w-3.5 h-3.5" />
          <span>Suivi & Journal des Activités</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Historique des Activités Réalisées
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Retrouvez l'ensemble de vos quiz, résumés générés et jeux de fiches créés pour réviser à tout moment.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'all'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          Vue Globale
        </button>
        <button
          onClick={() => setActiveTab('quizzes')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 ${
            activeTab === 'quizzes'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Quiz ({history?.quizzes?.length || 0})</span>
        </button>
        <button
          onClick={() => setActiveTab('summaries')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 ${
            activeTab === 'summaries'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Résumés ({history?.summaries?.length || 0})</span>
        </button>
        <button
          onClick={() => setActiveTab('flashcards')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 ${
            activeTab === 'flashcards'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Fiches de Révision ({history?.flashcards?.length || 0})</span>
        </button>
      </div>

      {/* Quizzes List */}
      {(activeTab === 'all' || activeTab === 'quizzes') && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-teal-600" />
            <span>Quiz et Évaluations Réalisés</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {history?.quizzes?.map((q) => (
              <div
                key={q.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-start justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 uppercase">
                      {q.quiz_type}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(q.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {q.title}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Document source : {q.doc_name || 'Support de cours'}
                  </p>
                  <p className="text-xs font-semibold text-teal-600 dark:text-teal-400 mt-2">
                    Score : {q.score}% ({q.completed ? 'Complété' : 'En cours'})
                  </p>
                </div>

                <Link
                  to="/student/quiz"
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-600 transition-colors shrink-0"
                  title="Reprendre l'activité"
                >
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summaries List */}
      {(activeTab === 'all' || activeTab === 'summaries') && (
        <div className="space-y-4 pt-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <span>Résumés et Synthèses Documentaires</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {history?.summaries?.map((s) => (
              <div
                key={s.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                    {s.target_pages} page(s)
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(s.created_at).toLocaleDateString()}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  {s.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 italic">
                  "{s.snippet}"
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flashcards List */}
      {(activeTab === 'all' || activeTab === 'flashcards') && (
        <div className="space-y-4 pt-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-600" />
            <span>Fiches de Révision Créées</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {history?.flashcards?.map((f) => (
              <div
                key={f.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-start justify-between"
              >
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300">
                    {f.cards_count} fiches
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-2">
                    {f.title}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">Source : {f.doc_name}</p>
                </div>
                <Link
                  to="/student/flashcards"
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-600 transition-colors shrink-0"
                >
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
