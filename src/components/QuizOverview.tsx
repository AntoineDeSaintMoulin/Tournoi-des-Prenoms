import React, { useEffect, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';
import { formatPoints } from '../utils/odds';
import { Avatar } from './Avatar';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface Overview {
  attempts: number;
  successes: number;
  // Fourni par la base une fois supabase/quiz_suivi.sql collé
  players?: {
    name: string;
    avatar: string | null;
    success: boolean;
    answered_at: string;
    mistakes?: { q: number; given: string | null }[];
  }[];
  thefts: {
    thief: string | null;
    thief_avatar?: string | null;
    victim: string | null;
    victim_avatar?: string | null;
    amount: number;
    stolen_at: string;
  }[];
}

// Libellés courts des 5 questions, dans l'ordre du quiz (voir QuizModal)
const QUESTION_LABELS = ['Rencontre', 'Demande en mariage', 'Le chien', "L'adresse", 'Réponse à la commune'];

const time = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const PlayerChip: React.FC<{ name: string; avatar?: string | null }> = ({ name, avatar }) => (
  <span className="inline-flex items-start gap-1.5 min-w-0">
    {avatar !== undefined && <Avatar avatar={avatar ?? ''} name={name} className="w-5 h-5 shrink-0 mt-0.5" />}
    <strong className="text-white break-words [overflow-wrap:anywhere]">{name}</strong>
  </span>
);

/** Espace Parents : bilan du quiz des 8es et liste des vols (n'apparaît qu'une fois le quiz commencé) */
export const QuizOverview: React.FC = () => {
  const { users, bets } = useTournament();
  const [data, setData] = useState<Overview | null>(null);
  const [showPlayers, setShowPlayers] = useState(false);
  // Fermé par défaut à chaque ouverture de l'onglet « Suivi des paris »
  const [open, setOpen] = useState(false);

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

  const players = data.players;
  const failed = players?.filter((p) => !p.success) ?? [];
  const succeeded = players?.filter((p) => p.success) ?? [];

  return (
    <div className="bg-slate-900 border border-amber-500/30 rounded-3xl p-4 sm:p-6 shadow-xl space-y-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block font-black text-white">🦹 Quiz des 8es et vols</span>
          {!open && (
            <span className="block text-xs text-slate-400 mt-0.5">
              {data.successes}/{data.attempts} sans faute · {data.thefts.length} vol{data.thefts.length > 1 ? 's' : ''}
            </span>
          )}
        </span>
        <span className="shrink-0 w-8 h-8 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center text-amber-300">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <>
          <div className="flex items-center justify-end gap-3">
            {players ? (
              <button
                type="button"
                onClick={() => setShowPlayers((v) => !v)}
                aria-expanded={showPlayers}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
              >
                {data.successes}/{data.attempts} sans faute
                {showPlayers ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                {data.successes}/{data.attempts} sans faute
              </span>
            )}
          </div>

          {showPlayers && players && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { title: `❌ Raté (${failed.length})`, list: failed, tone: 'text-rose-300' },
                { title: `✅ Sans faute (${succeeded.length})`, list: succeeded, tone: 'text-emerald-300' },
              ].map((g) => (
                <div key={g.title} className="rounded-2xl bg-slate-950 border border-slate-800 p-3">
                  <div className={`text-xs font-black mb-2 ${g.tone}`}>{g.title}</div>
                  {g.list.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Personne.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {g.list.map((p, i) => (
                        <li key={i} className="text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <PlayerChip name={p.name} avatar={p.avatar} />
                            <span className="shrink-0 text-[11px] text-slate-500 tabular-nums mt-0.5">{time(p.answered_at)}</span>
                          </div>
                          {!p.success && p.mistakes && p.mistakes.length > 0 && (
                            <ul className="ml-6 mt-0.5 space-y-0.5">
                              {p.mistakes.map((m) => (
                                <li key={m.q} className="text-xs text-slate-400">
                                  {QUESTION_LABELS[m.q] ?? `Question ${m.q + 1}`} :{' '}
                                  <span className="font-semibold text-rose-300">{m.given ?? 'pas de réponse'}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          {data.thefts.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Aucun vol pour l'instant.</p>
          ) : (
            <ul className="space-y-1.5">
              {data.thefts.map((t, i) => (
                <li key={i} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-slate-500 text-xs tabular-nums">{time(t.stolen_at)}</span>
                    <span className="font-black text-amber-300">{formatPoints(Number(t.amount))}</span>
                  </div>
                  <div className="flex flex-wrap items-start gap-x-1.5 gap-y-1">
                    <PlayerChip name={t.thief ?? 'Compte supprimé'} avatar={t.thief_avatar} />
                    <span className="text-slate-400">a volé</span>
                    <PlayerChip name={t.victim ?? 'Compte supprimé'} avatar={t.victim_avatar} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
};
