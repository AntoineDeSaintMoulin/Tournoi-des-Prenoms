import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';
import { Avatar } from './Avatar';
import { formatPoints } from '../utils/odds';
import { CheckCircle2, Search, XCircle } from 'lucide-react';

// Quiz des 8es de finale : le 31 décembre 2026 (heure de Paris) uniquement, une seule tentative.
// Tout bon = un vol de 500 points, à utiliser le jour même. Les réponses sont vérifiées par la base
// (fonctions submit_quiz / steal_points du script supabase/quiz_vol.sql).
// Pour voir le quiz avant : ajouter ?quiz=1 à l'adresse de l'appli.
const QUIZ_DAY = '2026-12-31';
const LATER_KEY = 'prenom_tournament_quiz_later';
const STEAL_MAX = 500;

const QUESTIONS: { question: string; options: string[]; detail?: string }[] = [
  { question: 'Où est-ce que Mathilde et Antoine ont appris à se connaître ?', options: ['Venezuela', 'Thaïlande', 'Vietnam'] },
  {
    question: "Où est-ce qu'Antoine a demandé Mathilde en mariage ?",
    options: ['Philippines', 'Caraïbes', 'Îles Canaries'],
    detail: 'À Fuerteventura, plus précisément !',
  },
  { question: 'Comment s’appelle leur chien ?', options: ['Bobby', 'Nasus', 'Milo'] },
  { question: 'Où habitent Mathilde et Antoine ?', options: ['Rue du Cactus', 'Rue du Sapin', 'Rue du Noyer'] },
  {
    question: "Qu'a répondu Mathilde à la commune quand l'échevin lui a demandé si elle voulait prendre Antoine pour époux ?",
    options: ['Oui', 'Non', 'Peut-être'],
  },
];

const isQuizDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) === QUIZ_DAY;
const forced = () => {
  try {
    return new URLSearchParams(window.location.search).get('quiz') === '1';
  } catch {
    return false;
  }
};
const laterGet = (userId: string) => {
  try {
    return sessionStorage.getItem(`${LATER_KEY}_${userId}`) === 'true';
  } catch {
    return false;
  }
};
const laterSet = (userId: string) => {
  try {
    sessionStorage.setItem(`${LATER_KEY}_${userId}`, 'true');
  } catch {
    /* navigation privée : sans conséquence */
  }
};

const shuffle = <T,>(arr: T[]) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

type Step = 'loading' | 'hidden' | 'intro' | 'questions' | 'submitting' | 'failed' | 'won' | 'pick' | 'stealing' | 'stolen' | 'closed';

export const QuizModal: React.FC = () => {
  const { currentUser, users, bets } = useTournament();
  const userId = currentUser?.id ?? '';
  const active = !!currentUser && currentUser.role === 'bettor' && (isQuizDay() || forced());

  const [step, setStep] = useState<Step>('loading');
  const [answers, setAnswers] = useState<(string | null)[]>(QUESTIONS.map(() => null));
  const [correct, setCorrect] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ amount: number; victim: string } | null>(null);

  // L'ordre des réponses est mélangé pour chaque joueur
  const shuffled = useMemo(() => QUESTIONS.map((q) => shuffle(q.options)), []);

  useEffect(() => {
    if (!active) return setStep('hidden');
    if (laterGet(userId) && !forced()) return setStep('hidden');
    let cancelled = false;
    supabase.rpc('quiz_state', { p_user_id: userId }).then(({ data, error: err }) => {
      if (cancelled) return;
      if (err || !data) return setStep('hidden');
      const st = data as { attempted: boolean; success: boolean; stolen: boolean };
      if (!st.attempted) setStep('intro');
      else if (st.success && !st.stolen) setStep('pick');
      else setStep('hidden');
    });
    return () => {
      cancelled = true;
    };
  }, [active, userId]);

  // Cibles possibles : joueurs du classement (au moins un pari), avec des points disponibles
  const targets = useMemo(() => {
    const bettorIds = new Set(bets.map((b) => b.userId));
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.role === 'bettor' && u.id !== userId && bettorIds.has(u.id) && u.points > 0)
      .filter((u) => !q || u.name.toLowerCase().includes(q))
      .sort((a, b) => b.points - a.points);
  }, [users, bets, userId, search]);

  if (step === 'hidden' || step === 'loading') return null;

  const later = () => {
    laterSet(userId);
    setStep('hidden');
  };

  const submit = async () => {
    setError('');
    setStep('submitting');
    const { data, error: err } = await supabase.rpc('submit_quiz', { p_user_id: userId, p_answers: answers });
    if (err || !data) {
      setError("Oups, tes réponses ne sont pas passées. Réessaie dans un instant !");
      return setStep('questions');
    }
    const res = data as { status: string; success?: boolean; correct?: string[] };
    if (res.status === 'closed') return setStep('closed');
    if (res.status === 'not_player') return setStep('hidden');
    setCorrect(res.correct ?? []);
    if (res.success) {
      setStep('won');
      confetti({ particleCount: 160, spread: 100, origin: { y: 0.4 }, zIndex: 70 });
    } else {
      setStep('failed');
    }
  };

  const steal = async (victimId: string, victimName: string, available: number) => {
    const amount = Math.min(STEAL_MAX, available);
    if (!window.confirm(`Voler ${formatPoints(amount)} à ${victimName} ? Tu n'as droit qu'à un seul vol.`)) return;
    setError('');
    setStep('stealing');
    const { data, error: err } = await supabase.rpc('steal_points', { p_thief_id: userId, p_victim_id: victimId });
    if (err || !data) {
      setError("Oups, le vol n'est pas passé. Réessaie dans un instant !");
      return setStep('pick');
    }
    const res = data as { status: string; amount?: number; victim_name?: string };
    if (res.status === 'ok') {
      setResult({ amount: Number(res.amount), victim: res.victim_name ?? victimName });
      setStep('stolen');
      confetti({ particleCount: 120, spread: 90, origin: { y: 0.45 }, colors: ['#facc15', '#f59e0b', '#ffffff'], zIndex: 70 });
      return;
    }
    if (res.status === 'closed') return setStep('closed');
    if (res.status === 'already') return setStep('hidden');
    setError(
      res.status === 'empty'
        ? `${res.victim_name ?? victimName} n'a plus de points disponibles. Choisis une autre cible !`
        : 'Cette cible ne peut pas être volée. Choisis-en une autre !'
    );
    setStep('pick');
  };

  const card = 'relative w-full max-w-md rounded-3xl border border-amber-500/40 bg-slate-900 shadow-2xl text-slate-100 flex flex-col modal-max-h overflow-hidden';
  const primaryBtn =
    'w-full rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed';
  const laterBtn = 'w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-white';

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label="Quiz des 8es de finale">
      <div className={card}>
        <div className="overflow-y-auto p-5 sm:p-6">
          {step === 'intro' && (
            <div className="text-center space-y-4">
              <div className="text-5xl" aria-hidden>🏁</div>
              <h2 className="font-rules text-3xl text-amber-300">Bienvenue en 8es de finale !</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                La moitié du chemin est parcourue ! Pour lancer cette seconde moitié du jeu, un petit quiz a été préparé pour
                voir si vous connaissez bien <strong className="text-white">Antoine & Mathilde</strong>.
              </p>
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-100 text-left space-y-1.5">
                <p>🎯 <strong>5 questions</strong>, une seule tentative.</p>
                <p>🦹 <strong>Tout bon ?</strong> Tu gagnes le droit de <strong>voler 500 points</strong> au joueur de ton choix.</p>
                <p>⏳ Le quiz et le vol ne sont possibles qu'<strong>aujourd'hui</strong>, jusqu'à minuit.</p>
              </div>
              <button type="button" className={primaryBtn} onClick={() => setStep('questions')}>
                C'est parti !
              </button>
              <button type="button" className={laterBtn} onClick={later}>
                Plus tard
              </button>
            </div>
          )}

          {(step === 'questions' || step === 'submitting') && (
            <div className="space-y-5">
              <h2 className="font-rules text-2xl text-amber-300 text-center">Le quiz d'Antoine & Mathilde</h2>
              {QUESTIONS.map((q, i) => (
                <fieldset key={i} className="space-y-2">
                  <legend className="text-sm font-bold text-white mb-2">
                    <span className="text-amber-400">{i + 1}.</span> {q.question}
                  </legend>
                  <div className="grid gap-2">
                    {shuffled[i].map((opt) => {
                      const selected = answers[i] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={step === 'submitting'}
                          onClick={() => setAnswers((prev) => prev.map((a, j) => (j === i ? opt : a)))}
                          aria-pressed={selected}
                          className={`w-full text-left rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all ${
                            selected
                              ? 'bg-amber-500 border-amber-400 text-slate-950'
                              : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-500/60'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
              {error && <p className="text-xs text-rose-400 text-center">{error}</p>}
              <button
                type="button"
                className={primaryBtn}
                disabled={answers.some((a) => !a) || step === 'submitting'}
                onClick={submit}
              >
                {step === 'submitting'
                  ? 'Vérification…'
                  : answers.some((a) => !a)
                  ? `Réponds aux ${QUESTIONS.length} questions`
                  : 'Valider mes réponses (une seule tentative)'}
              </button>
            </div>
          )}

          {(step === 'failed' || step === 'won') && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="text-5xl" aria-hidden>{step === 'won' ? '🏆' : '😅'}</div>
                <h2 className="font-rules mt-2 text-3xl text-amber-300">{step === 'won' ? 'Sans faute !' : 'Raté !'}</h2>
                <p className="mt-1 text-sm text-slate-300">
                  {step === 'won'
                    ? 'Tu connais vraiment bien Antoine & Mathilde. Tu as gagné un vol de 500 points !'
                    : 'Il fallait tout bon pour gagner le vol. Voici les bonnes réponses :'}
                </p>
              </div>
              {step === 'failed' && (
                <ul className="space-y-2">
                  {QUESTIONS.map((q, i) => {
                    const ok = answers[i] === correct[i];
                    return (
                      <li key={i} className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-sm">
                        <div className="text-slate-300">{q.question}</div>
                        <div className="mt-1 flex items-center gap-1.5 font-bold text-emerald-300">
                          <CheckCircle2 className="w-4 h-4 shrink-0" /> {correct[i]}
                        </div>
                        {q.detail && <div className="ml-5 text-xs text-slate-400">{q.detail}</div>}
                        {!ok && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-rose-300">
                            <XCircle className="w-4 h-4 shrink-0" /> Ta réponse : {answers[i]}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {step === 'won' ? (
                <button type="button" className={primaryBtn} onClick={() => setStep('pick')}>
                  Choisir ma victime 🦹
                </button>
              ) : (
                <button type="button" className={primaryBtn} onClick={() => setStep('hidden')}>
                  Tant pis, bonne chance pour la suite !
                </button>
              )}
            </div>
          )}

          {(step === 'pick' || step === 'stealing') && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="text-5xl" aria-hidden>🦹</div>
                <h2 className="font-rules mt-2 text-3xl text-amber-300">Qui vas-tu voler ?</h2>
                <p className="mt-1 text-sm text-slate-300">
                  Tu voles jusqu'à <strong className="text-white">500 points</strong> au joueur de ton choix, ou tout ce qu'il a
                  s'il en a moins. Les mises en cours sont protégées. Ta victime saura que c'est toi !
                </p>
                <p className="mt-1 text-xs text-amber-200/80">À utiliser aujourd'hui, avant minuit.</p>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Chercher un joueur"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
              </div>
              {error && <p className="text-xs text-rose-400 text-center">{error}</p>}
              <ul className="space-y-2">
                {targets.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      disabled={step === 'stealing'}
                      onClick={() => steal(u.id, u.name, u.points)}
                      className="w-full flex items-center gap-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/60 px-3 py-2.5 text-left transition-all disabled:opacity-50"
                    >
                      <Avatar avatar={u.avatar} name={u.name} className="w-9 h-9" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-white truncate">{u.name}</span>
                        <span className="block text-[11px] text-slate-400">{formatPoints(u.points)} disponibles</span>
                      </span>
                      <span className="shrink-0 text-xs font-black text-amber-300">−{formatPoints(Math.min(STEAL_MAX, u.points))}</span>
                    </button>
                  </li>
                ))}
                {targets.length === 0 && <li className="text-center text-sm text-slate-500 italic py-4">Aucun joueur à voler.</li>}
              </ul>
              <button type="button" className={laterBtn} onClick={later} disabled={step === 'stealing'}>
                Plus tard (avant minuit !)
              </button>
            </div>
          )}

          {step === 'stolen' && result && (
            <div className="text-center space-y-4">
              <div className="text-6xl" aria-hidden>💰</div>
              <h2 className="font-rules text-3xl text-amber-300">Vol réussi !</h2>
              <p className="text-sm text-slate-200">
                Tu as volé <strong className="text-amber-300">{formatPoints(result.amount)}</strong> à{' '}
                <strong className="text-white">{result.victim}</strong>. Ils sont déjà sur ton solde.
              </p>
              <p className="text-xs text-slate-400">{result.victim} va recevoir un message avec ton nom… gare à la vengeance ! 😈</p>
              <button type="button" className={primaryBtn} onClick={() => setStep('hidden')}>
                Mouahaha 😈
              </button>
            </div>
          )}

          {step === 'closed' && (
            <div className="text-center space-y-4">
              <div className="text-5xl" aria-hidden>⏰</div>
              <h2 className="font-rules text-3xl text-amber-300">Trop tard !</h2>
              <p className="text-sm text-slate-300">Le quiz et le vol n'étaient possibles que le 31 décembre.</p>
              <button type="button" className={primaryBtn} onClick={() => setStep('hidden')}>
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
