import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  FolderOpen,
  Trash2,
  Edit2,
  Plus,
  BookOpen,
  ExternalLink,
  Layers,
  CheckCircle,
} from 'lucide-react';

export default function CourseSupervision() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCourses = async () => {
    try {
      const data = await api.getCourses();
      setCourses(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleDeleteCourse = async (id) => {
    if (!window.confirm('Supprimer définitivement ce cours et toutes ses ressources ?')) return;
    try {
      await api.deleteCourse(id);
      fetchCourses();
    } catch (err) {
      alert(err.message || 'Erreur lors de la suppression.');
    }
  };

  const handleDeleteResource = async (resId) => {
    if (!window.confirm('Supprimer cette ressource ?')) return;
    try {
      await api.deleteResource(resId);
      fetchCourses();
    } catch (err) {
      alert(err.message || 'Erreur.');
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Supervision Globale des Cours & Ressources
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez l'ensemble des contenus pédagogiques publiés par les enseignants sur LearnTAE.
        </p>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="space-y-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between flex-wrap gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {course.subject}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">
                      Niveau {course.level}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {course.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Enseignant responsable :{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {course.teacher_name}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDeleteCourse(course.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer le cours</span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                {course.description}
              </p>

              {/* Resources list inside course */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Ressources rattachées ({course.resources?.length || 0})
                </h4>

                {course.resources?.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {course.resources.map((res) => (
                      <div
                        key={res.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-start justify-between text-xs"
                      >
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase">
                            {res.resource_type} • {res.level}
                          </span>
                          <h5 className="font-bold text-slate-800 dark:text-slate-200">
                            {res.title}
                          </h5>
                          <p className="text-[11px] text-slate-500 line-clamp-1">
                            {res.description || res.content_text}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteResource(res.id)}
                          className="p-1 text-rose-400 hover:text-rose-600 rounded"
                          title="Supprimer la ressource"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Aucune ressource rattachée pour l'instant.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
