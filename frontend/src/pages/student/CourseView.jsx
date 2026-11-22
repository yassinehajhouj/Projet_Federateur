import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  BookOpen,
  Filter,
  CheckCircle,
  Video,
  FileText,
  ExternalLink,
  Layers,
  Sparkles,
} from 'lucide-react';

export default function CourseView() {
  const [courses, setCourses] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [enrollStatus, setEnrollStatus] = useState({});

  useEffect(() => {
    async function fetchCourses() {
      setLoading(true);
      try {
        const params = {};
        if (subjectFilter) params.subject = subjectFilter;
        if (levelFilter) params.level = levelFilter;
        const data = await api.getCourses(params);
        setCourses(data);
        if (data.length > 0 && !selectedCourse) {
          setSelectedCourse(data[0]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchCourses();
  }, [subjectFilter, levelFilter]);

  const handleEnroll = async (courseId) => {
    try {
      const res = await api.enrollCourse(courseId);
      setEnrollStatus((prev) => ({ ...prev, [courseId]: true }));
    } catch (err) {
      console.error(err);
    }
  };

  const subjects = ['Linux', 'Python', 'Intelligence Artificielle', 'Développement Web'];

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Catalogue des Cours & Ressources
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Consultez l'ensemble des formations disponibles, organisées par matière et niveau de maîtrise.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap gap-4 items-center">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Filter className="w-4 h-4" />
          <span>Filtres :</span>
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="">Toutes les matières</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="">Tous les niveaux</option>
          <option value="debutant">Débutant</option>
          <option value="intermediaire">Intermédiaire</option>
          <option value="avance">Avancé</option>
        </select>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Courses List */}
          <div className="space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              Liste des cours ({courses.length})
            </h3>
            {courses.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCourse(c)}
                className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                  selectedCourse?.id === c.id
                    ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 ring-2 ring-teal-500/20 shadow-md'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    {c.subject}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 capitalize">
                    {c.level}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  {c.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {c.description}
                </p>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>{c.resources?.length || 0} ressources</span>
                  <span className="text-teal-600 font-medium">Voir le contenu</span>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Course Content Details */}
          {selectedCourse && (
            <div className="lg:col-span-2 space-y-6">
              <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-start justify-between flex-wrap gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                      {selectedCourse.category} • Niveau {selectedCourse.level}
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {selectedCourse.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Enseignant : {selectedCourse.teacher_name}
                    </p>
                  </div>

                  <button
                    onClick={() => handleEnroll(selectedCourse.id)}
                    className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs shadow-md shadow-teal-500/20 transition-all flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>
                      {enrollStatus[selectedCourse.id] ? 'Inscrit au cours' : "S'inscrire à ce cours"}
                    </span>
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-2">
                  {selectedCourse.description}
                </p>
              </div>

              {/* Resources included */}
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Ressources pédagogiques associées ({selectedCourse.resources?.length || 0})
                </h3>

                {selectedCourse.resources?.length > 0 ? (
                  <div className="space-y-3">
                    {selectedCourse.resources.map((res) => (
                      <div
                        key={res.id}
                        className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                              {res.resource_type}
                            </span>
                            <span className="text-xs font-medium text-slate-400">
                              Niveau {res.level}
                            </span>
                          </div>
                          <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                            {res.title}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {res.description}
                          </p>
                          {res.content_text && (
                            <p className="text-xs font-mono bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg text-slate-700 dark:text-slate-300 mt-2">
                              {res.content_text}
                            </p>
                          )}
                        </div>

                        {res.external_url ? (
                          <a
                            href={res.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-teal-600 shrink-0 transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : res.file_url ? (
                          <a
                            href={res.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-teal-600 shrink-0 transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400 text-sm">
                    Aucune ressource rattachée à ce cours.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
