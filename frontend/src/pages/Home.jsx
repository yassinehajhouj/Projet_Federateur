import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  Brain,
  Layers,
  FileText,
  Compass,
  GraduationCap,
  Shield,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Cpu,
  BarChart3,
  Award,
} from 'lucide-react';

export default function Home() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const handleQuickLogin = async (email, password, redirectPath) => {
    try {
      await login(email, password);
      navigate(redirectPath);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-24 py-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 text-center">
        {/* Glow effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-teal-500/20 via-indigo-500/20 to-teal-400/10 blur-[100px] -z-10 rounded-full" />

        <div className="max-w-4xl mx-auto px-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-semibold mb-6 shadow-sm">
            <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Plateforme d'Apprentissage Adaptatif propulsée par IA Générative</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight sm:leading-none">
            Apprenez plus vite avec{' '}
            <span className="bg-gradient-to-r from-teal-600 via-teal-700 to-indigo-600 dark:from-teal-400 dark:via-teal-300 dark:to-indigo-400 bg-clip-text text-transparent">
              LearnTAE & l'IA
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Génération automatique de quiz interactifs conversationnels, résumés ciblés, fiches de révision et recommandations personnalisées selon votre niveau réel.
          </p>

          <div className="mt-10 flex flex-wrap justify-center gap-4">
            {user ? (
              <Link
                to={
                  user.role === 'admin'
                    ? '/admin/dashboard'
                    : user.role === 'enseignant'
                    ? '/teacher/dashboard'
                    : '/student/dashboard'
                }
                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-teal-500/25 flex items-center gap-2 transition-all hover:scale-[1.02]"
              >
                <span>Accéder à mon Espace ({user.role.toUpperCase()})</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-teal-500/25 flex items-center gap-2 transition-all hover:scale-[1.02]"
                >
                  <span>Créer mon compte</span>
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <Link
                  to="/login"
                  className="px-8 py-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-800 dark:text-slate-100 font-semibold shadow-sm transition-all"
                >
                  Se connecter
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Quick Demo Access Bar */}
      <section className="max-w-5xl mx-auto px-4">
        <div className="p-6 rounded-3xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 backdrop-blur-sm">
          <div className="text-center mb-5">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Accès Démonstration Rapide
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
              Connectez-vous en un clic avec l'un des trois profils
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Apprenant */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-800/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-semibold text-sm">
                  <BookOpen className="w-4 h-4" />
                  <span>Espace Apprenant</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Karim Benali • Quiz IA, résumés, fiches, recommandations adaptatives.
                </p>
              </div>
              <button
                onClick={() => handleQuickLogin('apprenant@learntae.com', 'Student@1234!', '/student/dashboard')}
                className="mt-4 w-full py-2 px-3 text-xs font-semibold rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/80 border border-teal-200 dark:border-teal-700 transition-colors"
              >
                Tester en tant qu'Apprenant
              </button>
            </div>

            {/* Enseignant */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-sm">
                  <GraduationCap className="w-4 h-4" />
                  <span>Espace Enseignant</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Dr. Amina Mansouri • Publication cours, gestion ressources et suivi apprenants.
                </p>
              </div>
              <button
                onClick={() => handleQuickLogin('enseignant@learntae.com', 'Prof@1234!', '/teacher/dashboard')}
                className="mt-4 w-full py-2 px-3 text-xs font-semibold rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 transition-colors"
              >
                Tester en tant qu'Enseignant
              </button>
            </div>

            {/* Admin */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800/60 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-semibold text-sm">
                  <Shield className="w-4 h-4" />
                  <span>Espace Administrateur</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Admin Système • Supervision générale, gestion utilisateurs, config Ollama.
                </p>
              </div>
              <button
                onClick={() => handleQuickLogin('admin@learntae.com', 'Admin@1234!', '/admin/dashboard')}
                className="mt-4 w-full py-2 px-3 text-xs font-semibold rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/80 border border-rose-200 dark:border-rose-700 transition-colors"
              >
                Tester en tant qu'Admin
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features Grid */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            Une Suite Complète de Fonctionnalités Intelligentes
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400 text-sm">
            Conçue pour transformer des documents pédagogiques statiques en parcours actifs et personnalisés.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-xl transition-all duration-300 group">
            <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Quiz IA Conversationnels
            </h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Importez un PDF ou Word et générez des quiz QCM, Vrai/Faux ou Rédactionnels affichés dans une interface interactive style ChatGPT avec correction automatique.
            </p>
          </div>

          {/* Card 2 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-xl transition-all duration-300 group">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Recommandation par Niveau
            </h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Sélectionnez un cours (ex: Linux) et votre niveau (Débutant, Intermédiaire, Avancé) pour obtenir des vidéos, PDF, exercices pratiques et corrigés ciblés.
            </p>
          </div>

          {/* Card 3 */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-xl transition-all duration-300 group">
            <div className="w-12 h-12 rounded-2xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Fiches & Résumés Ciblés
            </h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              Synthétisez vos cours en 1 à 10 pages ou générez des jeux de flashcards 3D interactives avec répétition espacée et mémorisation active.
            </p>
          </div>
        </div>
      </section>

      {/* 5 Intelligent Modules Banner */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="p-10 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 text-white shadow-2xl border border-slate-800">
          <div className="max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
              Architecture Technique & Intelligence Artificielle
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold mt-2">
              Les 5 Modules Intelligents Intégrés à LearnTAE
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 text-teal-400 font-bold text-sm mb-1">
                <Cpu className="w-4 h-4" /> 1. Génération LLM
              </div>
              <p className="text-xs text-slate-300">
                Génération automatique de quiz, résumés et fiches de révision via modèle Ollama local.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm mb-1">
                <Brain className="w-4 h-4" /> 2. Recherche RAG
              </div>
              <p className="text-xs text-slate-300">
                Extraction vectorielle et recherche documentaire contextuelle dans les PDF et cours importés.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm mb-1">
                <Sparkles className="w-4 h-4" /> 3. Adaptive Learning
              </div>
              <p className="text-xs text-slate-300">
                Programme d'étude personnalisé ajusté dynamiquement selon les scores et points faibles.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-1">
                <Compass className="w-4 h-4" /> 4. Recommandations
              </div>
              <p className="text-xs text-slate-300">
                Algorithmes de recommandation de cours, vidéos, tutoriels et exercices par niveau.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-1">
                <BarChart3 className="w-4 h-4" /> 5. Learning Analytics
              </div>
              <p className="text-xs text-slate-300">
                Suivi fin des performances, graphiques de progression et détection des difficultés.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
