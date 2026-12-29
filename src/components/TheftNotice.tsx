import React, { useEffect, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';
import { Avatar } from './Avatar';
import { formatPoints } from '../utils/odds';

interface Theft {
  id: number;
  amount: number;
  stolen_at: string;
  thief_name: string;
  thief_avatar: string | null;
}

/** Prévient la victime d'un vol (à sa prochaine ouverture de l'appli, ou tout de suite si elle est connectée) */
export const TheftNotice: React.FC = () => {
  const { currentUser } = useTournament();
  const userId = currentUser?.id ?? '';
  const points = currentUser?.points;
  const [thefts, setThefts] = useState<Theft[]>([]);

  // Vérifie à l'ouverture et dès que le solde change (un vol fait baisser le solde)
  useEffect(() => {
    if (!userId || currentUser?.role !== 'bettor') return;
    let cancelled = false;
    supabase.rpc('my_unseen_thefts', { p_victim_id: userId }).then(({ data, error }) => {
      if (!cancelled && !error && Array.isArray(data)) setThefts(data as Theft[]);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, points, currentUser?.role]);

  if (thefts.length === 0) return null;

  const total = thefts.reduce((s, t) => s + Number(t.amount), 0);
  const close = async () => {
    setThefts([]);
    await supabase.rpc('mark_thefts_seen', { p_victim_id: userId });
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Tu t'es fait voler">
      <div className="animate-pop w-full max-w-sm rounded-3xl border-2 border-rose-500/60 bg-gradient-to-b from-rose-950 to-slate-900 p-6 text-center shadow-2xl text-slate-100">
        <div className="text-6xl" aria-hidden>🚨</div>
        <h2 className="font-rules mt-2 text-3xl text-rose-300">Au voleur !</h2>
        <p className="mt-2 text-sm text-slate-300">
          {thefts.length > 1 ? `Tu t'es fait voler ${formatPoints(total)} au total :` : "Tu t'es fait voler !"}
        </p>
        <ul className="mt-4 space-y-2">
          {thefts.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-xl bg-slate-950/70 border border-rose-500/30 px-3 py-2.5 text-left">
              <Avatar avatar={t.thief_avatar ?? ''} name={t.thief_name} className="w-9 h-9" />
              <span className="flex-1 min-w-0 text-sm">
                <strong className="text-white">{t.thief_name}</strong> t'a volé{' '}
                <strong className="text-rose-300">{formatPoints(Number(t.amount))}</strong>
              </span>
              <span aria-hidden>🦹</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-xl bg-rose-500 hover:bg-rose-400 px-4 py-3 text-sm font-black text-white shadow-md transition-all"
        >
          Grrr… je me vengerai ! 😤
        </button>
      </div>
    </div>
  );
};
