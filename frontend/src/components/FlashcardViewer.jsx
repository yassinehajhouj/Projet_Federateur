import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Shuffle,
  Download,
  Layers,
  Sparkles,
  CheckCircle,
} from 'lucide-react';

export default function FlashcardViewer({ flashcardSet }) {
  const [cards, setCards] = useState(flashcardSet.cards || []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [learnedCards, setLearnedCards] = useState(new Set());

  const currentCard = cards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleShuffle = () => {
    setIsFlipped(false);
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
  };

  const toggleLearned = (idx) => {
    const updated = new Set(learnedCards);
    if (updated.has(idx)) {
      updated.delete(idx);
    } else {
      updated.add(idx);
    }
    setLearnedCards(updated);
  };

  const handleDownload = () => {
    const textContent = cards
      .map(
        (c, i) =>
          `Fiche #${i + 1} [${c.tag || 'Concept'}]\nQ: ${c.front}\nR: ${c.back}\n-----------------------------------\n`
      )
      .join('\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${flashcardSet.title.replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!cards.length || !currentCard) {
    return (
      <div className="p-8 text-center text-slate-500">
        Aucune fiche de révision disponible dans ce jeu.
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Fiche {currentIndex + 1} sur {cards.length}
          </span>
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
            {flashcardSet.title}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShuffle}
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            title="Mélanger les fiches"
          >
            <Shuffle className="w-4 h-4" />
            <span className="hidden sm:inline">Mélanger</span>
          </button>
          <button
            onClick={handleDownload}
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            title="Exporter les fiches en texte"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Exporter</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-teal-500 to-indigo-600 rounded-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
        />
      </div>

      {/* 3D Flip Card Container */}
      <div
        onClick={() => setIsFlipped(!isFlipped)}
        className="w-full h-80 cursor-pointer perspective-1000 select-none group"
      >
        <div
          className={`relative w-full h-full rounded-3xl transition-transform duration-500 transform-style-3d shadow-xl border ${
            isFlipped ? 'rotate-y-180' : ''
          } ${
            learnedCards.has(currentIndex)
              ? 'border-emerald-400 dark:border-emerald-600'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          {/* Card Front */}
          <div className="absolute inset-0 w-full h-full backface-hidden p-8 rounded-3xl bg-white dark:bg-slate-800 flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {currentCard.tag || 'Concept clé'}
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <RotateCw className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" />
                Cliquer pour retourner
              </span>
            </div>

            <div className="my-auto text-center px-4">
              <h4 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                {currentCard.front}
              </h4>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>{flashcardSet.doc_name}</span>
              <span className="text-teal-600 dark:text-teal-400 font-semibold">Recto</span>
            </div>
          </div>

          {/* Card Back */}
          <div className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 p-8 rounded-3xl bg-gradient-to-br from-teal-900 via-slate-900 to-indigo-950 text-white flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/40">
                Explication & Solution
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <RotateCw className="w-3.5 h-3.5" />
                Cliquer pour retourner
              </span>
            </div>

            <div className="my-auto text-left px-2 overflow-y-auto max-h-44">
              <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                {currentCard.back}
              </p>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>{flashcardSet.doc_name}</span>
              <span className="text-teal-400 font-semibold">Verso</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={handlePrev}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium transition-all shadow-sm"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Précédente</span>
        </button>

        <button
          onClick={() => toggleLearned(currentIndex)}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
            learnedCards.has(currentIndex)
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          <span>
            {learnedCards.has(currentIndex) ? 'Marquée comme sue' : 'Marquer comme sue'}
          </span>
        </button>

        <button
          onClick={handleNext}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-medium transition-all shadow-md shadow-teal-500/20"
        >
          <span>Suivante</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
