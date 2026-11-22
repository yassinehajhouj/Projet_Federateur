import React, { useState } from 'react';
import { api } from '../../services/api';
import {
  FileText,
  Upload,
  Sparkles,
  Download,
  Copy,
  Check,
  RotateCcw,
  AlertCircle,
  FileCheck,
} from 'lucide-react';

export default function AISummaryGenerator() {
  const [file, setFile] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [targetPages, setTargetPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (!file && !textContent.trim()) {
      setError('Veuillez importer un document (PDF / Word) ou coller du texte.');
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
      formData.append('target_pages', targetPages);

      const data = await api.generateSummary(formData);
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Erreur lors de la génération du résumé.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!summary?.content) return;
    navigator.clipboard.writeText(summary.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!summary?.content) return;
    const blob = new Blob([summary.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${summary.title.replace(/\s+/g, '_')}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Synthèse Documentaire Intelligente</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Génération de Résumés par IA
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Obtenez une synthèse claire, structurée et calibrée selon le nombre de pages souhaité.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Generator Form */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
        <form onSubmit={handleGenerate} className="space-y-6">
          {/* File upload or text */}
          <div>
            <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
              Document pédagogique à résumer (PDF, Word, TXT)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                  file
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <input
                  type="file"
                  id="summary-file-input"
                  accept=".pdf,.docx,.doc,.txt"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      setFile(e.target.files[0]);
                      setTextContent('');
                    }
                  }}
                  className="hidden"
                />
                <label htmlFor="summary-file-input" className="cursor-pointer block">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center mb-3">
                    {file ? <FileCheck className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
                  </div>
                  {file ? (
                    <div>
                      <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300 truncate max-w-xs mx-auto">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {(file.size / 1024).toFixed(1)} Ko • Prêt à la synthèse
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
                  placeholder="Ou collez directement votre document ici..."
                  className="w-full h-full p-4 text-xs font-mono rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>
          </div>

          {/* Number of pages slider */}
          <div>
            <label className="block text-sm font-bold text-slate-900 dark:text-white mb-2">
              Nombre de pages souhaité pour le résumé :{' '}
              <span className="text-indigo-600 dark:text-indigo-400 font-extrabold">
                {targetPages} {targetPages > 1 ? 'pages' : 'page'} (~{targetPages * 350} mots)
              </span>
            </label>
            <input
              type="range"
              min="1"
              max="5"
              value={targetPages}
              onChange={(e) => setTargetPages(parseInt(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>1 page (Synthèse condensée)</span>
              <span>2-3 pages (Résumé structuré)</span>
              <span>5 pages (Guide complet)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-500 hover:to-teal-500 text-white font-bold text-base shadow-xl shadow-indigo-500/25 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Génération du résumé en cours...</span>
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

      {/* Generated Summary Display */}
      {summary && (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                Calibré pour {summary.target_pages} page(s)
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {summary.title}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copié !' : 'Copier'}</span>
              </button>
              <button
                onClick={handleDownload}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger (Markdown)</span>
              </button>
            </div>
          </div>

          {/* Render Markdown Summary */}
          <div className="prose dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed text-sm bg-slate-50/50 dark:bg-slate-800/40 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
            {summary.content}
          </div>
        </div>
      )}
    </div>
  );
}
