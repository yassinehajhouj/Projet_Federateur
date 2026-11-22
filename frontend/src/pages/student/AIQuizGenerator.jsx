import React, { useState } from 'react';
import { api } from '../../services/api';
import QuizChatInterface from '../../components/QuizChatInterface';
import {
  Brain,
  Upload,
  FileText,
  Sparkles,
  HelpCircle,
  CheckCircle,
  FileCheck,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';

export default function AIQuizGenerator() {
  const [file, setFile] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [quizType, setQuizType] = useState('qcm'); // qcm, vrai_faux, redactionnel
  const [numQuestions, setNumQuestions] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatedQuiz, setGeneratedQuiz] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (!file && !textContent.trim()) {
      setError('Veuillez importer un document (PDF / Word) ou coller du texte pédagogique.');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('text_content', textContent);
      }
      formData.append('quiz_type', quizType);
      formData.append('num_questions', numQuestions);

      const quizData = await api.generateQuiz(formData);
      setGeneratedQuiz(quizData);
    } catch (err) {
      setError(err.message || 'Erreur lors de la génération du quiz par IA.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setGeneratedQuiz(null);
    setFile(null);
    setTextContent('');
    setError('');
  };

  const handleSubmitAnswers = async (answers) => {
    if (!generatedQuiz) return;
    const res = await api.submitQuiz(generatedQuiz.id, answers);
    return res;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Title */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Module LLM & Évaluation Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Génération de Quiz par Intelligence Artificielle
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Transformez vos documents de cours en quiz interactifs dans une interface conversationnelle style ChatGPT.
          </p>
        </div>

        {generatedQuiz && (
          <button
            onClick={handleReset}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Nouveau Quiz</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Show generation form or Chat Interface */}
      {!generatedQuiz ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-8">
          <form onSubmit={handleGenerate} className="space-y-6">
            {/* 1. Document Input */}
            <div>
              <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
                1. Document pédagogique source (PDF, Word, TXT)
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* File Upload Zone */}
                <div
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                    file
                      ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/20'
                      : 'border-slate-300 dark:border-slate-700 hover:border-teal-500 bg-slate-50/50 dark:bg-slate-800/40'
                  }`}
                >
                  <input
                    type="file"
                    id="quiz-file-input"
                    accept=".pdf,.docx,.doc,.txt"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setFile(e.target.files[0]);
                        setTextContent('');
                      }
                    }}
                    className="hidden"
                  />
                  <label htmlFor="quiz-file-input" className="cursor-pointer block">
                    <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 mx-auto flex items-center justify-center mb-3">
                      {file ? <FileCheck className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
                    </div>
                    {file ? (
                      <div>
                        <p className="text-sm font-semibold text-teal-800 dark:text-teal-300 truncate max-w-xs mx-auto">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {(file.size / 1024).toFixed(1)} Ko • Prêt à l'analyse
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          Cliquez pour importer un fichier
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Formats acceptés : PDF, DOCX, DOC, TXT
                        </p>
                      </div>
                    )}
                  </label>
                </div>

                {/* Direct Text Paste */}
                <div>
                  <textarea
                    rows={5}
                    value={textContent}
                    onChange={(e) => {
                      setTextContent(e.target.value);
                      if (e.target.value) setFile(null);
                    }}
                    placeholder="Ou collez directement ici le texte ou un extrait de votre cours..."
                    className="w-full h-full p-4 text-xs font-mono rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* 2. Quiz Type Selection (QCM, Vrai/Faux, Rédactionnel) */}
            <div>
              <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
                2. Choisir le type de quiz
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setQuizType('qcm')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    quizType === 'qcm'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    QCM
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Questions à choix multiples avec 4 options et une seule bonne réponse.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizType('vrai_faux')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    quizType === 'vrai_faux'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    Vrai ou Faux
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Évaluation rapide de propositions clés fondées sur le document.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizType('redactionnel')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    quizType === 'redactionnel'
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    Questions Rédactionnelles
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Questions ouvertes sollicitant raisonnement et explications approfondies.
                  </p>
                </button>
              </div>
            </div>

            {/* 3. Number of questions */}
            <div>
              <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
                3. Nombre de questions souhaité :{' '}
                <span className="text-teal-600 dark:text-teal-400 font-extrabold">{numQuestions}</span>
              </label>
              <input
                type="range"
                min="3"
                max="10"
                value={numQuestions}
                onChange={(e) => setNumQuestions(parseInt(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>3 questions</span>
                <span>5 questions</span>
                <span>8 questions</span>
                <span>10 questions</span>
              </div>
            </div>

            {/* Submit button */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-teal-600 via-teal-700 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-bold text-base shadow-xl shadow-teal-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Génération du quiz en cours via le modèle IA local...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Lancer la génération automatique du quiz</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Interactive Conversational ChatGPT-like Quiz Interface */
        <QuizChatInterface
          quiz={generatedQuiz}
          onSubmitAnswers={handleSubmitAnswers}
        />
      )}
    </div>
  );
}
