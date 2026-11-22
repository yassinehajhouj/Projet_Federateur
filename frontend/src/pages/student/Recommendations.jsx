import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  Sparkles,
  BookOpen,
  Layers,
  FileText,
  Video,
  FileCheck,
  CheckCircle,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Award,
} from 'lucide-react';

export default function Recommendations() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState('debutant'); // debutant, intermediaire, avance
  const [resourcesData, setResourcesData] = useState(null);
  const [loadingResources, setLoadingResources] = useState(false);
  const [adaptiveData, setAdaptiveData] = useState(null);
  const [activeTab, setActiveTab] = useState('guided'); // 'guided' | 'adaptive'

  // Step 1 & 2: Load available courses
  useEffect(() => {
    async function loadInitial() {
      try {
        const courseList = await api.getRecommendationCourses();
        setCourses(courseList);
        if (courseList.length > 0) {
          // Preselect first course (e.g., Linux)
          setSelectedCourse(courseList[0]);
        }
        const adaptive = await api.getAdaptiveRecommendations();
        setAdaptiveData(adaptive);
      } catch (err) {
        console.error(err);
      }
    }
    loadInitial();
  }, []);

  // Step 6: When course or level changes, fetch resources
  useEffect(() => {
    async function fetchResources() {
      if (!selectedCourse) return;
      setLoadingResources(true);
      try {
        const data = await api.getRecommendedResources(selectedCourse.id, selectedLevel);
        setResourcesData(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingResources(false);
      }
    }
    fetchResources();
  }, [selectedCourse, selectedLevel]);

  const getResourceTypeIcon = (type) => {
    switch (type) {
      case 'pdf':
        return <FileText className="w-5 h-5 text-rose-500" />;
      case 'video':
        return <Video className="w-5 h-5 text-indigo-500" />;
      case 'exercise':
        return <HelpCircle className="w-5 h-5 text-amber-500" />;
      case 'solution':
        return <CheckCircle className="w-5 h-5 text-emerald-500" />;
      case 'tutorial':
        return <Layers className="w-5 h-5 text-cyan-500" />;
      default:
        return <BookOpen className="w-5 h-5 text-teal-500" />;
    }
  };

  const getResourceTypeLabel = (type) => {
    const map = {
      pdf: 'Document PDF',
      video: 'Vidéo pédagogique',
      course: 'Cours détaillé',
      exercise: 'Exercice pratique',
      solution: 'Solution & Corrigé',
      tutorial: 'Tutoriel guidé',
      link: 'Ressource externe',
    };
    return map[type] || 'Ressource complémentaire';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Système de Recommandation Intelligente</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Recommandation des Ressources Pédagogiques
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Explorez les ressources ciblées par matière et niveau, ou consultez les recommandations adaptatives selon vos résultats de quiz.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
        <button
          onClick={() => setActiveTab('guided')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'guided'
              ? 'border-teal-600 text-teal-600 dark:text-teal-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Recommandation par Cours & Niveau</span>
        </button>

        <button
          onClick={() => setActiveTab('adaptive')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'adaptive'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Parcours Adaptatif IA (Calculé selon vos scores)</span>
        </button>
      </div>

      {activeTab === 'guided' ? (
        <div className="space-y-8">
          {/* Step 1 & 2 & 3: Course Selection */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs flex items-center justify-center font-bold">
                  1
                </span>
                Sélectionnez un Cours
              </h3>
              <span className="text-xs text-slate-400">
                {courses.length} cours disponibles
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {courses.map((course) => (
                <button
                  key={course.id}
                  onClick={() => setSelectedCourse(course)}
                  className={`p-4 rounded-2xl border text-left transition-all group ${
                    selectedCourse?.id === course.id
                      ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                    {course.subject}
                  </p>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-1 group-hover:text-teal-600 transition-colors">
                    {course.title}
                  </h4>
                  <p className="text-xs text-slate-400 mt-2">
                    {course.resources_count} ressources disponibles
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Step 4 & 5: Level Selection */}
          {selectedCourse && (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-bold">
                    2
                  </span>
                  Sélectionnez votre Niveau d'Apprentissage pour {selectedCourse.title}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Débutant */}
                <button
                  type="button"
                  onClick={() => setSelectedLevel('debutant')}
                  className={`p-5 rounded-2xl border text-left transition-all ${
                    selectedLevel === 'debutant'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Niveau 1
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base mt-2">
                    Débutant
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Fondements, notions clés, commandes de base et exercices guidés pas à pas.
                  </p>
                </button>

                {/* Intermédiaire */}
                <button
                  type="button"
                  onClick={() => setSelectedLevel('intermediaire')}
                  className={`p-5 rounded-2xl border text-left transition-all ${
                    selectedLevel === 'intermediaire'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 ring-2 ring-indigo-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                    Niveau 2
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base mt-2">
                    Intermédiaire
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Automatisation, POO, scripts avancés et cas pratiques d'application.
                  </p>
                </button>

                {/* Avancé */}
                <button
                  type="button"
                  onClick={() => setSelectedLevel('avance')}
                  className={`p-5 rounded-2xl border text-left transition-all ${
                    selectedLevel === 'avance'
                      ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/50 ring-2 ring-purple-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                    Niveau 3
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base mt-2">
                    Avancé
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Architectures complexes, sécurité approfondie, diagnostic et optimisation.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Step 6: Recommended Resources Display */}
          {selectedCourse && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-cyan-600 text-white text-xs flex items-center justify-center font-bold">
                      3
                    </span>
                    Ressources Pédagogiques Recommandées ({resourcesData?.total_resources || 0})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Affichage des ressources pour : {selectedCourse.title} • Niveau {selectedLevel.toUpperCase()}
                  </p>
                </div>
              </div>

              {loadingResources ? (
                <div className="py-12 flex justify-center">
                  <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : resourcesData?.resources?.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {resourcesData.resources.map((res) => (
                    <div
                      key={res.id}
                      className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {getResourceTypeIcon(res.resource_type)}
                            <span>{getResourceTypeLabel(res.resource_type)}</span>
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 uppercase">
                            {res.level}
                          </span>
                        </div>

                        <h4 className="font-bold text-slate-900 dark:text-white text-base">
                          {res.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                          {res.description || res.content_text}
                        </p>

                        {/* If text content like exercise or solution, show a clean expandable preview */}
                        {res.content_text && (
                          <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
                            {res.content_text}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">
                          {selectedCourse.subject}
                        </span>

                        {res.external_url ? (
                          <a
                            href={res.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors"
                          >
                            <span>Consulter la ressource</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : res.file_url ? (
                          <a
                            href={res.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors"
                          >
                            <span>Ouvrir le fichier</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="text-xs text-teal-600 dark:text-teal-400 font-semibold">
                            Ressource intégrée
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400 text-sm">
                  Aucune ressource disponible pour ce niveau spécifique pour l'instant.
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Adaptive Learning AI Tab */
        <div className="space-y-6">
          <div className="p-8 rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-950 text-white shadow-xl">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
                  Diagnostic Adaptatif Personnalisé
                </span>
                <h3 className="text-2xl font-bold mt-1">
                  Statut de l'Apprenant : {adaptiveData?.learner_status}
                </h3>
                <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
                  {adaptiveData?.guidance}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md text-center">
                <span className="text-xs text-slate-300 block">Niveau Conseillé</span>
                <span className="text-xl font-extrabold uppercase text-teal-300 mt-1 block">
                  {adaptiveData?.suggested_level}
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Moyenne : {adaptiveData?.avg_score}%
                </span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base mb-4">
              Ressources Prioritaires Recommandées pour Vous :
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {adaptiveData?.recommended_resources?.map((res) => (
                <div
                  key={res.id}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                        {res.course_title}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 uppercase">
                        {res.level}
                      </span>
                    </div>
                    <h5 className="font-bold text-slate-900 dark:text-white text-sm">
                      {res.title}
                    </h5>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    {res.external_url ? (
                      <a
                        href={res.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                      >
                        <span>Accéder</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-teal-600 font-semibold">Recommandé</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
