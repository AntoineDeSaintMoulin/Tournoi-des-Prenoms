import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { useTournament } from '../context/TournamentContext';

// Visible toute la journée du 25 décembre 2026 (heure de Paris), une seule fois par joueur.
// Pour la tester avant : ajouter ?noel=1 à l'adresse de l'appli.
const SEEN_KEY = 'prenom_tournament_noel_2026_seen';

const isChristmasInParis = () => {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return day === '2026-12-25';
};

const forced = () => {
  try {
    return new URLSearchParams(window.location.search).get('noel') === '1';
  } catch {
    return false;
  }
};

const readSeen = (userId: string) => {
  try {
    return localStorage.getItem(`${SEEN_KEY}_${userId}`) === 'true';
  } catch {
    return false;
  }
};

export const ChristmasModal: React.FC = () => {
  const { currentUser } = useTournament();
  const userId = currentUser?.id ?? '';
  const [closed, setClosed] = useState(false);
  const open = !!currentUser && !closed && (forced() || (isChristmasInParis() && !readSeen(userId)));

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
    const colors = ['#e11d48', '#16a34a', '#facc15', '#ffffff'];
    const shoot = () => {
      confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, zIndex: 70 });
      confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, zIndex: 70 });
    };
    shoot();
    const t1 = setTimeout(shoot, 900);
    const t2 = setTimeout(
      () => confetti({ particleCount: 120, spread: 100, origin: { y: 0.35 }, colors, shapes: ['star'], zIndex: 70 }),
      1800
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [open]);

  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(`${SEEN_KEY}_${userId}`, 'true');
    } catch {
      /* navigation privée : la fenêtre se fermera simplement */
    }
    setClosed(true);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden"
      onClick={close}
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

      <div
        onClick={(e) => e.stopPropagation()}
        className="noel-card relative w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-rose-700 via-rose-800 to-emerald-900 p-6 text-center shadow-2xl shadow-rose-900/50"
      >
        <div className="text-6xl noel-santa" aria-hidden>
          🎅
        </div>
        <div className="mt-1 text-2xl tracking-widest" aria-hidden>
          🎄 ⭐ 🎁 ⭐ 🎄
        </div>
        <h2 className="font-rules mt-3 text-4xl text-amber-200 drop-shadow">Joyeux Noël !</h2>
        <p className="mt-3 text-sm text-rose-50 leading-relaxed">
          Pour fêter Noël, le Père Noël a glissé un cadeau dans la hotte de chaque joueur :
        </p>
        <div className="noel-gift mx-auto mt-4 inline-flex flex-col items-center rounded-2xl bg-amber-300 px-6 py-3 text-slate-950 shadow-lg">
          <span className="text-3xl font-black font-mono">+1 000 PTS</span>
          <span className="text-[11px] font-bold uppercase tracking-wider">offerts à tous les joueurs</span>
        </div>
        <p className="mt-4 text-xs text-rose-100/90">Ils sont déjà sur ton solde. À toi de bien les miser !</p>
        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-xl bg-white px-4 py-3 text-sm font-black text-rose-700 shadow-md transition-transform hover:scale-[1.02] active:scale-95"
        >
          Merci Père Noël ! 🎁
        </button>
      </div>
    </div>
  );
};
