import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';

// Visible toute la journée du 25 décembre 2026 (heure de Paris).
// Chaque joueur doit appuyer sur « Récupérer mon cadeau » pour recevoir ses 1 000 points
// (fonction Supabase claim_christmas_gift : une seule fois par joueur, uniquement le 25).
// Pour voir le pop-up avant : ajouter ?noel=1 à l'adresse de l'appli.
const LATER_KEY = 'prenom_tournament_noel_2026_later';
const PARENT_SEEN_KEY = 'prenom_tournament_noel_2026_parent_seen';
const COLORS = ['#e11d48', '#16a34a', '#facc15', '#ffffff'];

const isChristmasInParis = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) === '2026-12-25';

const forced = () => {
  try {
    return new URLSearchParams(window.location.search).get('noel') === '1';
  } catch {
    return false;
  }
};

const storageGet = (store: 'local' | 'session', key: string) => {
  try {
    return (store === 'local' ? localStorage : sessionStorage).getItem(key) === 'true';
  } catch {
    return false;
  }
};
const storageSet = (store: 'local' | 'session', key: string) => {
  try {
    (store === 'local' ? localStorage : sessionStorage).setItem(key, 'true');
  } catch {
    /* navigation privée : sans conséquence */
  }
};

type Step = 'checking' | 'offer' | 'claiming' | 'claimed' | 'already' | 'closed' | 'error' | 'hidden';

export const ChristmasModal: React.FC = () => {
  const { currentUser } = useTournament();
  const userId = currentUser?.id ?? '';
  const isParent = currentUser?.role === 'parent';
  const active = !!currentUser && (forced() || isChristmasInParis());
  const [step, setStep] = useState<Step>('checking');

  // Faut-il proposer le cadeau ? (pas déjà récupéré, pas reporté à plus tard pendant cette visite)
  useEffect(() => {
    if (!active) return setStep('hidden');
    if (isParent) return setStep(storageGet('local', `${PARENT_SEEN_KEY}_${userId}`) && !forced() ? 'hidden' : 'offer');
    if (storageGet('session', `${LATER_KEY}_${userId}`) && !forced()) return setStep('hidden');
    let cancelled = false;
    setStep('checking');
    supabase.rpc('christmas_gift_claimed', { p_user_id: userId }).then(({ data, error }) => {
      if (cancelled) return;
      // En cas d'erreur de lecture, on propose quand même : le serveur refusera un second cadeau
      setStep(!error && data === true ? 'hidden' : 'offer');
    });
    return () => {
      cancelled = true;
    };
  }, [active, isParent, userId]);

  const open = step !== 'hidden' && step !== 'checking';

  // Flocons de neige : positions tirées une fois
  const flakes = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        left: Math.random() * 100,
        size: 10 + Math.random() * 16,
        duration: 6 + Math.random() * 8,
        delay: -Math.random() * 12,
        drift: (Math.random() - 0.5) * 80,
        char: i % 3 === 0 ? '❄️' : i % 3 === 1 ? '❅' : '❆',
      })),
    []
  );

  useEffect(() => {
    if (!open) return;
    const shoot = () => {
      confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORS, zIndex: 70 });
      confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORS, zIndex: 70 });
    };
    shoot();
    const t = setTimeout(shoot, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const later = () => {
    if (isParent) storageSet('local', `${PARENT_SEEN_KEY}_${userId}`);
    else storageSet('session', `${LATER_KEY}_${userId}`);
    setStep('hidden');
  };

  const claim = async () => {
    setStep('claiming');
    const { data, error } = await supabase.rpc('claim_christmas_gift', { p_user_id: userId });
    if (error) return setStep('error');
    if (data === 'ok') {
      setStep('claimed');
      confetti({ particleCount: 180, spread: 110, origin: { y: 0.45 }, colors: COLORS, shapes: ['star', 'circle'], zIndex: 70 });
    } else if (data === 'already') setStep('already');
    else if (data === 'closed') setStep('closed');
    else setStep('error');
  };

  const done = step === 'claimed' || step === 'already' || step === 'closed';

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Joyeux Noël"
    >
      {/* Neige */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {flakes.map((f, i) => (
          <span
            key={i}
            className="noel-flake absolute -top-10 text-white/80"
            style={
              {
                left: `${f.left}%`,
                fontSize: `${f.size}px`,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
                '--drift': `${f.drift}px`,
              } as React.CSSProperties
            }
          >
            {f.char}
          </span>
        ))}
      </div>

      <div className="noel-card relative w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-rose-700 via-rose-800 to-emerald-900 p-6 text-center shadow-2xl shadow-rose-900/50">
        <div className="text-6xl noel-santa" aria-hidden>
          🎅
        </div>
        <div className="mt-1 text-2xl tracking-widest" aria-hidden>
          🎄 ⭐ 🎁 ⭐ 🎄
        </div>
        <h2 className="font-rules mt-3 text-4xl text-amber-200 drop-shadow">Joyeux Noël !</h2>

        {isParent ? (
          <>
            <p className="mt-3 text-sm text-rose-50 leading-relaxed">
              Aujourd'hui, le Père Noël offre <strong className="text-amber-200">1 000 points</strong> à chaque joueur. Ils
              doivent appuyer sur « Récupérer mon cadeau » avant minuit pour les recevoir.
            </p>
            <button
              type="button"
              onClick={later}
              className="mt-5 w-full rounded-xl bg-white px-4 py-3 text-sm font-black text-rose-700 shadow-md transition-transform hover:scale-[1.02] active:scale-95"
            >
              Joyeux Noël ! 🎄
            </button>
          </>
        ) : (
          <>
            {!done && (
              <p className="mt-3 text-sm text-rose-50 leading-relaxed">
                Pour fêter Noël, le Père Noël a glissé un cadeau dans ta hotte :
              </p>
            )}

            <div className="noel-gift mx-auto mt-4 inline-flex flex-col items-center rounded-2xl bg-amber-300 px-6 py-3 text-slate-950 shadow-lg">
              <span className="text-3xl font-black font-mono">+1 000 PTS</span>
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {step === 'claimed' ? 'ajoutés à ton solde !' : 'cadeau du Père Noël'}
              </span>
            </div>

            {step === 'claimed' && (
              <p className="mt-4 text-sm font-bold text-amber-100">Ils sont sur ton solde. À toi de bien les miser !</p>
            )}
            {step === 'already' && <p className="mt-4 text-sm text-rose-50">Tu as déjà récupéré ton cadeau de Noël. 😉</p>}
            {step === 'closed' && (
              <p className="mt-4 text-sm text-rose-50">Le cadeau ne peut être récupéré que le 25 décembre.</p>
            )}
            {step === 'error' && (
              <p className="mt-4 text-sm font-bold text-amber-100">Oups, le cadeau n'est pas passé. Réessaie dans un instant !</p>
            )}
            {(step === 'offer' || step === 'claiming' || step === 'error') && (
              <p className="mt-4 text-xs text-rose-100/90">
                Appuie sur le bouton pour le récupérer. Tu as toute la journée du 25 décembre : à minuit, il disparaît !
              </p>
            )}

            {done ? (
              <button
                type="button"
                onClick={() => setStep('hidden')}
                className="mt-5 w-full rounded-xl bg-white px-4 py-3 text-sm font-black text-rose-700 shadow-md transition-transform hover:scale-[1.02] active:scale-95"
              >
                Merci Père Noël ! 🎄
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={claim}
                  disabled={step === 'claiming'}
                  className="mt-5 w-full rounded-xl bg-white px-4 py-3 text-base font-black text-rose-700 shadow-md transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-70"
                >
                  {step === 'claiming' ? 'Ouverture du cadeau…' : 'Récupérer mon cadeau de Noël 🎁'}
                </button>
                <button
                  type="button"
                  onClick={later}
                  disabled={step === 'claiming'}
                  className="mt-2 w-full py-1.5 text-xs font-semibold text-rose-100/80 hover:text-white"
                >
                  Plus tard
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
