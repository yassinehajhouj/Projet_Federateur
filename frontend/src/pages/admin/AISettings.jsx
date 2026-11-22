import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  Cpu,
  Brain,
  Sparkles,
  CheckCircle,
  AlertCircle,
  Play,
  RotateCw,
  Sliders,
  Database,
  Layers,
} from 'lucide-react';

export default function AISettings() {
  const [settings, setSettings] = useState(null);
  const [selectedModel, setSelectedModel] = useState('');
  const [testPrompt, setTestPrompt] = useState('Explique en deux phrases le rôle d\'un système d\'apprentissage adaptatif pour un étudiant.');
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });
  const [loading, setLoading] = useState(true);

  const fetchSettings = async () => {
    try {
      const data = await api.getAISettings();
      setSettings(data);
      setSelectedModel(data.active_model);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ text: '', type: '' });
    try {
      const res = await api.updateAISettings(selectedModel);
      setMsg({ text: res.message || 'Configuration mise à jour avec succès.', type: 'success' });
      fetchSettings();
    } catch (err) {
      setMsg({ text: err.message || 'Erreur lors de la mise à jour.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestInference = async () => {
    setTesting(true);
    setTestResult(null);
    const startTime = Date.now();
    try {
      const res = await api.testAI(testPrompt);
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      setTestResult({ ...res, elapsed });
    } catch (err) {
      setTestResult({ success: false, error: err.message });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold mb-2">
          <Cpu className="w-3.5 h-3.5" />
          <span>Supervision IA Locale & Ollama</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Configuration des Services d'Intelligence Artificielle
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez la liaison avec le serveur Ollama de votre machine, configurez le modèle actif et testez l'inférence locale en direct.
        </p>
      </div>

      {msg.text && (
        <div
          className={`p-4 rounded-2xl text-sm flex items-center gap-2.5 ${
            msg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-rose-600" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Serveur Ollama
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                settings?.status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
              }`}
            />
          </div>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white">
            {settings?.status === 'online' ? 'Connecté (En ligne)' : 'Inactif'}
          </p>
          <p className="text-xs text-slate-500 font-mono">{settings?.service_url}</p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Modèle LLM Actif
          </span>
          <p className="text-xl font-extrabold text-teal-600 dark:text-teal-400">
            {settings?.active_model}
          </p>
          <p className="text-xs text-slate-500">
            {settings?.available_models?.length || 0} modèles locaux disponibles
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Module RAG Embeddings
          </span>
          <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {settings?.embedding_model}
          </p>
          <p className="text-xs text-slate-500">Recherche sémantique vectorielle activée</p>
        </div>
      </div>

      {/* Model Selection Settings Form */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
          <Sliders className="w-5 h-5 text-rose-600" />
          <span>Sélection du Modèle IA pour la Génération</span>
        </h3>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Modèle Ollama pour les quiz, résumés et fiches :
            </label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              {settings?.available_models?.map((m) => (
                <option key={m} value={m}>
                  {m} {m === 'qwen2.5:0.5b' ? '(Recommandé pour CPU - Ultra rapide)' : m === 'qwen3:4b' ? '(Raisonnement approfondi)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              💡 Recommandation de performance pour cette machine :
            </p>
            <p>
              Le modèle <strong>qwen2.5:0.5b</strong> (téléchargé et lié) répond en ~2 secondes sur votre processeur Intel Core i5. Le modèle <strong>qwen3:4b</strong> génère des raisonnements plus complexes mais nécessite plus de temps de calcul CPU.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md shadow-rose-500/20 disabled:opacity-50 transition-all flex items-center gap-2"
            >
              <RotateCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              <span>{saving ? 'Enregistrement...' : 'Appliquer ce modèle'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Live Inference Testing Console */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
          <Play className="w-5 h-5 text-emerald-600" />
          <span>Console de Test d'Inférence IA en Direct</span>
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Prompt de test à envoyer au modèle :
            </label>
            <textarea
              rows={3}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <button
            type="button"
            onClick={handleTestInference}
            disabled={testing || !testPrompt.trim()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 disabled:opacity-50 transition-all flex items-center gap-2"
          >
            {testing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Génération locale en cours via {selectedModel}...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>Tester l'Inférence en Direct</span>
              </>
            )}
          </button>

          {/* Test Output Console */}
          {testResult && (
            <div className="mt-4 p-5 rounded-2xl bg-slate-950 text-slate-100 border border-slate-800 font-mono text-xs space-y-2">
              <div className="flex justify-between text-slate-400 pb-2 border-b border-slate-800">
                <span>Modèle utilisé : {testResult.model_used}</span>
                <span>Temps de réponse : {testResult.elapsed}s</span>
              </div>
              <div className="whitespace-pre-wrap leading-relaxed pt-1 text-emerald-400">
                {testResult.response || testResult.error}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
