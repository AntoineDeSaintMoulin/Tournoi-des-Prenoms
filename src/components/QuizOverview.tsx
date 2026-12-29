import React, { useEffect, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';
import { formatPoints } from '../utils/odds';

interface Overview {
  attempts: number;
  successes: number;
  thefts: { thief: string | null; victim: string | null; amount: number; stolen_at: string }[];
}

const time = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Espace Parents : bilan du quiz des 8es et liste des vols (n'apparaît qu'une fois le quiz commencé) */
export const QuizOverview: React.FC = () => {
  const { users, bets } = useTournament();
  const [data, setData] = useState<Overview | null>(null);

  // Rafraîchi à chaque changement de soldes ou de paris (un vol modifie deux soldes)
  useEffect(() => {
    let cancelled = false;
    supabase.rpc('quiz_overview').then(({ data: d, error }) => {
      if (!cancelled && !error && d) setData(d as Overview);
    });
    return () => {
      cancelled = true;
    };
  }, [users, bets]);

  if (!data || data.attempts === 0) return null;

  return (
    <div className="bg-slate-900 border border-amber-500/30 rounded-3xl p-4 sm:p-6 shadow-xl space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-black text-white">🦹 Quiz des 8es et vols</h3>
        <span className="text-xs text-slate-400">
          {data.successes}/{data.attempts} sans faute
        </span>
      </div>
      {data.thefts.length === 0 ? (
        <p className="text-sm text-slate-500 italic">Aucun vol pour l'instant.</p>
      ) : (
        <ul className="space-y-1.5">
          {data.thefts.map((t, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm">
              <span className="text-slate-500 text-xs tabular-nums">{time(t.stolen_at)}</span>
              <span className="flex-1 min-w-0 truncate">
                <strong className="text-white">{t.thief ?? 'Compte supprimé'}</strong>
                <span className="text-slate-400"> a volé </span>
                <strong className="text-white">{t.victim ?? 'Compte supprimé'}</strong>
              </span>
              <span className="shrink-0 font-black text-amber-300">{formatPoints(Number(t.amount))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
