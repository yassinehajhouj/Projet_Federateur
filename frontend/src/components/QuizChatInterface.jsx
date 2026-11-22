import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  Send,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  Award,
  BookOpen,
  ArrowRight,
  Lightbulb,
} from 'lucide-react';

export default function QuizChatInterface({ quiz, onSubmitAnswers, isSubmitting }) {
  const [messages, setMessages] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [question_id]: answer }
  const [textInput, setTextInput] = useState('');
  const [quizCompleted, setQuizCompleted] = useState(quiz.completed || false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const messagesEndRef = useRef(null);

  const questions = quiz.questions || [];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initial greeting message
  useEffect(() => {
    if (quiz.completed && quiz.answers_data) {
      // If quiz was already answered before
      setQuizCompleted(true);
      setSubmissionResult({
        score: quiz.score,
        earned_points: quiz.earned_points,
        total_points: quiz.total_points,
        evaluated_details: quiz.answers_data,
      });
      setMessages([
        {
          id: 'welcome_completed',
          sender: 'ai',
          text: `Bonjour ! Vous avez déjà complété ce quiz avec un score de ${quiz.score}%. Voici l'historique complet de votre évaluation ci-dessous.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } else {
      // Start conversational quiz
      setMessages([
        {
          id: 'msg_welcome',
          sender: 'ai',
          text: `Bonjour ! J'ai analysé votre document **${quiz.doc_name || 'pédagogique'}** et préparé pour vous un **Quiz ${quiz.quiz_type.toUpperCase()}** de **${questions.length} questions**.\n\nPrenez le temps de bien lire chaque question. Êtes-vous prêt ? Voici votre première question :`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        {
          id: `msg_q_0`,
          sender: 'ai',
          isQuestion: true,
          question: questions[0],
          qIndex: 0,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [quiz]);

  const handleSelectAnswer = (qIndex, chosenAnswer) => {
    if (quizCompleted) return;

    const currentQ = questions[qIndex];
    const newAnswers = { ...answers, [currentQ.id]: chosenAnswer };
    setAnswers(newAnswers);

    // Add user answer message
    const userMsg = {
      id: `user_ans_${qIndex}`,
      sender: 'user',
      text: chosenAnswer,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextIndex = qIndex + 1;
    let nextMsgs = [userMsg];

    if (nextIndex < questions.length) {
      setCurrentQuestionIndex(nextIndex);
      // AI response acknowledging and introducing next question
      nextMsgs.push({
        id: `ai_trans_${nextIndex}`,
        sender: 'ai',
        text: `Réponse enregistrée ! Passons à la **Question ${nextIndex + 1} sur ${questions.length}** :`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      nextMsgs.push({
        id: `msg_q_${nextIndex}`,
        sender: 'ai',
        isQuestion: true,
        question: questions[nextIndex],
        qIndex: nextIndex,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      setMessages((prev) => [...prev, ...nextMsgs]);
    } else {
      // Quiz completed! Send to backend for evaluation
      const finalMsg = {
        id: 'msg_final_analyzing',
        sender: 'ai',
        text: `Bravo ! Vous avez répondu à l'ensemble des ${questions.length} questions. J'analyse vos réponses et calcule votre score détaillé...`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, ...nextMsgs, finalMsg]);
      triggerSubmit(newAnswers);
    }
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim() || quizCompleted) return;
    const ans = textInput.trim();
    setTextInput('');
    handleSelectAnswer(currentQuestionIndex, ans);
  };

  const triggerSubmit = async (finalAnswers) => {
    try {
      const formattedAnswers = Object.entries(finalAnswers).map(([qId, ans]) => ({
        question_id: parseInt(qId),
        user_answer: ans,
      }));

      const result = await onSubmitAnswers(formattedAnswers);
      setSubmissionResult(result);
      setQuizCompleted(true);

      // Trigger confetti if good score
      if (result.score >= 60) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: 'msg_results_summary',
          sender: 'ai',
          isResultCard: true,
          result: result,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      console.error('Submission error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: 'msg_err',
          sender: 'ai',
          text: `Une erreur est survenue lors de la correction : ${err.message}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  };

  return (
    <div className="flex flex-col h-[700px] bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
      {/* Chat Header */}
      <div className="px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-base">
              Tuteur Virtuel LearnTAE
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">
                Mode Conversationnel
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {quiz.title} • {questions.length} questions ({quiz.quiz_type.toUpperCase()})
            </p>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="flex items-center gap-3 text-right">
          <div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {quizCompleted ? 'Terminé' : `Question ${currentQuestionIndex + 1} / ${questions.length}`}
            </span>
            <div className="w-28 h-2 bg-slate-200 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-indigo-600 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    quizCompleted ? 100 : ((currentQuestionIndex + 1) / questions.length) * 100
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3.5 max-w-3xl ${
              msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
            }`}
          >
            {/* Avatar */}
            {msg.sender === 'ai' ? (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-sm mt-1">
                <Sparkles className="w-4 h-4" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-slate-700 dark:bg-slate-600 flex items-center justify-center text-white font-bold text-xs shrink-0 mt-1">
                Vous
              </div>
            )}

            {/* Bubble */}
            <div className={`space-y-3 flex-1 ${msg.sender === 'user' ? 'text-right' : ''}`}>
              <div
                className={`inline-block p-4 rounded-2xl text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20 rounded-tr-none text-left'
                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 shadow-sm rounded-tl-none'
                }`}
              >
                {msg.text && (
                  <div className="whitespace-pre-line prose dark:prose-invert prose-sm max-w-none">
                    {msg.text}
                  </div>
                )}

                {/* Render Question Item inside conversation */}
                {msg.isQuestion && (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                    <div className="font-semibold text-slate-900 dark:text-white mb-3 text-base">
                      {msg.question.question}
                    </div>

                    {msg.question.hint && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-lg mb-3 border border-amber-200/50 dark:border-amber-800/40">
                        <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                        <span>Indice : {msg.question.hint}</span>
                      </div>
                    )}

                    {/* Options if QCM or Vrai/Faux and not yet answered */}
                    {['qcm', 'vrai_faux'].includes(msg.question.type) &&
                      !answers[msg.question.id] &&
                      !quizCompleted && (
                        <div className="grid grid-cols-1 gap-2 pt-1">
                          {msg.question.options?.map((opt, oIdx) => (
                            <button
                              key={oIdx}
                              onClick={() => handleSelectAnswer(msg.qIndex, opt)}
                              className="text-left px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:border-teal-500 dark:hover:border-teal-500 hover:text-teal-900 dark:hover:text-teal-200 text-slate-800 dark:text-slate-200 font-medium transition-all duration-150 flex items-center justify-between group"
                            >
                              <span>{opt}</span>
                              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5" />
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                )}

                {/* Render Result Card inside conversation */}
                {msg.isResultCard && (
                  <div className="mt-2 space-y-4">
                    <div className="p-5 rounded-2xl bg-gradient-to-r from-teal-500 to-indigo-600 text-white shadow-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wider font-semibold opacity-90">
                            Résultat de votre Évaluation
                          </p>
                          <h4 className="text-3xl font-extrabold mt-1">
                            {msg.result.score}%
                          </h4>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                          <Award className="w-8 h-8" />
                        </div>
                      </div>
                      <p className="text-sm mt-2 opacity-95">
                        {msg.result.earned_points} / {msg.result.total_points} points obtenus.
                        {msg.result.score >= 80
                          ? ' Félicitations, maîtrise excellente des notions !'
                          : msg.result.score >= 50
                          ? ' Bon travail, continuez ainsi pour consolider vos acquis.'
                          : ' Prenez le temps de relire la fiche de révision et retentez le quiz.'}
                      </p>
                    </div>

                    {/* Detailed correction breakdown */}
                    <div className="space-y-3 pt-2">
                      <h5 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        Correction Détaillée & Explications Pédagogiques :
                      </h5>
                      {msg.result.evaluated_details?.map((item, idx) => (
                        <div
                          key={idx}
                          className={`p-3.5 rounded-xl border ${
                            item.is_correct
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                              : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {item.is_correct ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                            )}
                            <div className="flex-1">
                              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                                Q{idx + 1}. {item.question}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                <span className="font-medium">Votre réponse :</span>{' '}
                                <span className={item.is_correct ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-rose-700 dark:text-rose-300 font-semibold'}>
                                  {item.user_answer || '(Aucune réponse)'}
                                </span>
                              </p>
                              {!item.is_correct && (
                                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                                  <span className="font-medium">Réponse attendue :</span>{' '}
                                  {item.correct_answer}
                                </p>
                              )}
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 italic bg-white/60 dark:bg-slate-900/40 p-2 rounded-lg">
                                💡 {item.explanation || item.feedback}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-400 block px-1">{msg.timestamp}</span>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input bar for Rédactionnel or conversational queries */}
      {!quizCompleted && (
        <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <form onSubmit={handleTextSubmit} className="flex gap-2">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                questions[currentQuestionIndex]?.type === 'redactionnel'
                  ? 'Rédigez votre réponse détaillée ici...'
                  : 'Tapez votre réponse ou sélectionnez une option ci-dessus...'
              }
              className="flex-1 px-4 py-3 text-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || isSubmitting}
              className="px-5 py-3 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-md shadow-teal-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              <span>Envoyer</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
