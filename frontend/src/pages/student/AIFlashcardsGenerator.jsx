import React, { useState } from 'react';
import { api } from '../../services/api';
import FlashcardViewer from '../../components/FlashcardViewer';
import {
  Layers,
  Upload,
  Sparkles,
  RotateCcw,
  AlertCircle,
  FileCheck,
} from 'lucide-react';

export default function AIFlashcardsGenerator() {
  const [file, setFile] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [cardsCount, setCardsCount] = useState(6);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flashcardSet, setFlashcardSet] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (!file && !textContent.trim()) {
      setError('Veuillez importer un document ou saisir du texte pédagogique.');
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
      formData.append('cards_count', cardsCount);

      const data = await api.generateFlashcards(formData);
      setFlashcardSet(data);
    } catch (err) {
      setError(err.message || 'Erreur lors de la génération des fiches.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFlashcardSet(null);
    setFile(null);
    setTextContent('');
    setError('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Répétition Espacée & Mémorisation Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Génération de Fiches de Révision par IA
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Générez des cartes mémo interactives 3D pour réviser rapidement vos cours et consolider vos compétences.
          </p>
        </div>

        {flashcardSet && (
          <button
            onClick={handleReset}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Nouveau Jeu de Fiches</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!flashcardSet ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
          <form onSubmit={handleGenerate} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
                Document support (PDF, Word, TXT)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                    file
                      ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20'
                      : 'border-slate-300 dark:border-slate-700 hover:border-cyan-500 bg-slate-50/50 dark:bg-slate-800/40'
                  }`}
                >
                  <input
                    type="file"
                    id="flashcard-file-input"
                    accept=".pdf,.docx,.doc,.txt"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setFile(e.target.files[0]);
                        setTextContent('');
                      }
                    }}
                    className="hidden"
                  />
                  <label htmlFor="flashcard-file-input" className="cursor-pointer block">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-3">
                      {file ? <FileCheck className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
                    </div>
                    {file ? (
                      <div>
                        <p className="text-sm font-semibold text-cyan-800 dark:text-cyan-300 truncate max-w-xs mx-auto">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {(file.size / 1024).toFixed(1)} Ko • Prêt pour les fiches
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          Sélectionner un fichier de cours
                        </p>
                        <p className="text-xs text-slate-400 mt-1">PDF, DOCX, TXT</p>
                      </div>
                    )}
                  </label>
                </div>

                <div>
                  <textarea
                    rows={5}
                    value={textContent}
                    onChange={(e) => {
                      setTextContent(e.target.value);
                      if (e.target.value) setFile(null);
                    }}
                    placeholder="Ou collez directement vos notes de cours ici..."
                    className="w-full h-full p-4 text-xs font-mono rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
                Nombre de fiches souhaité :{' '}
                <span className="text-cyan-600 dark:text-cyan-400 font-extrabold">{cardsCount}</span>
              </label>
              <input
                type="range"
                min="4"
                max="12"
                value={cardsCount}
                onChange={(e) => setCardsCount(parseInt(e.target.value))}
                className="w-full accent-cyan-600 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>4 fiches (Essentiel)</span>
                <span>6 fiches (Équilibré)</span>
                <span>12 fiches (Détaillé)</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-base shadow-xl shadow-cyan-500/25 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Génération des fiches 3D en cours...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>Lancer la génération automatique</span>
                </>
              )}
            </button>
          </form>
        </div>
      ) : (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
          <FlashcardViewer flashcardSet={flashcardSet} />
        </div>
      )}
    </div>
  );
}
