import React, { useMemo } from 'react';
import { useTournament } from '../context/TournamentContext';
import { BabyName, Matchup } from '../types';
import { Crown, Trophy } from 'lucide-react';

const LABELS_FROM_FINAL = [
  'Grande Finale',
  'Demi-Finales',
  'Quarts de Finale',
  '8èmes de Finale',
  '16èmes de Finale',
  '32èmes de Finale',
];

interface ProjectedMatch {
  matchup: Matchup;
  nameA: BabyName | null;
  nameB: BabyName | null;
  winner: BabyName | null;
  source: 'played' | 'manual' | 'ranking';
}

// Même règle que la clôture automatique de minuit : le mieux classé gagne (égalité : le prénom A)
const better = (a: BabyName, b: BabyName) => ((a.parentRank ?? 999) <= (b.parentRank ?? 999) ? a : b);

/**
 * Arbre du tournoi avec les vainqueurs prévus (réservé à l'Espace Parents).
 * Match joué : vrai résultat. Sinon : choix manuel d'un parent, à défaut le mieux classé.
 * Les vainqueurs prévus remontent tour après tour jusqu'à la finale.
 */
export const ProjectedBracket: React.FC = () => {
  const { matchups, names } = useTournament();

  const { rounds, champion } = useMemo(() => {
    const byId = new Map<string, BabyName>(names.map((n) => [n.id, n]));
    const maxRound = matchups.length ? Math.max(...matchups.map((m) => m.round)) : 0;
    const result: ProjectedMatch[][] = [];

    for (let r = 1; r <= maxRound; r++) {
      const roundMatches = matchups.filter((m) => m.round === r).sort((a, b) => a.id - b.id);
      const prev = result[r - 2] ?? [];
      result.push(
        roundMatches.map((m, i) => {
          const nameA = m.nameA ?? prev[i * 2]?.winner ?? null;
          const nameB = m.nameB ?? prev[i * 2 + 1]?.winner ?? null;
          let winner: BabyName | null = null;
          let source: ProjectedMatch['source'] = 'ranking';
          if (m.status === 'completed' && m.winnerId) {
            winner = byId.get(m.winnerId) ?? null;
            source = 'played';
          } else if (m.parentChoiceId && [nameA?.id, nameB?.id].includes(m.parentChoiceId)) {
            winner = byId.get(m.parentChoiceId) ?? null;
            source = 'manual';
          } else if (nameA && nameB) {
            winner = better(nameA, nameB);
          }
          return { matchup: m, nameA, nameB, winner, source };
        })
      );
    }
    const finalRound = result[result.length - 1];
    return { rounds: result, champion: finalRound?.[0]?.winner ?? null };
  }, [matchups, names]);

  if (rounds.length === 0) {
    return <p className="text-xs text-slate-500 italic text-center py-4">Aucun tableau généré pour le moment.</p>;
  }

  const renderName = (n: BabyName | null, isWinner: boolean) => (
    <div
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
        isWinner ? 'bg-amber-500/15 text-amber-200 font-bold' : 'text-slate-400'
      }`}
    >
      <span className="truncate">{n ? n.name : 'À déterminer'}</span>
      <span className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
        {n?.parentRank != null && <span className="opacity-70">n°{n.parentRank}</span>}
        {isWinner && <Crown className="w-3 h-3 text-amber-400 fill-amber-400" />}
      </span>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Vainqueur prévu */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-amber-500/5 border border-amber-500/40">
        <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
        <div>
          <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-bold">Vainqueur prévu</div>
          <div className="text-lg font-black text-white">{champion?.name ?? '???'}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-500" /> Joué</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> En cours</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Prévu</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Choix manuel</span>
      </div>

      {[...rounds].reverse().map((roundMatches, idxFromFinal) => {
        const roundNumber = rounds.length - idxFromFinal;
        const label = LABELS_FROM_FINAL[idxFromFinal] ?? `Tour ${roundNumber}`;
        return (
          <div key={roundNumber}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2">{label}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {roundMatches.map(({ matchup, nameA, nameB, winner, source }) => {
                const dot =
                  source === 'manual'
                    ? 'bg-rose-400'
                    : matchup.status === 'completed'
                    ? 'bg-slate-500'
                    : matchup.status === 'live'
                    ? 'bg-emerald-400'
                    : 'bg-amber-400';
                return (
                  <div key={matchup.id} className="bg-slate-900 border border-slate-800 rounded-xl p-1.5">
                    <div className="flex items-center gap-1.5 px-1 pb-1 text-[10px] font-mono text-slate-500">
                      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                      J#{matchup.dayNumber}
                      {matchup.status === 'live' && <span className="text-emerald-400">· en cours</span>}
                      {source === 'manual' && <span className="text-rose-300">· choix manuel</span>}
                    </div>
                    {renderName(nameA, !!winner && winner.id === nameA?.id)}
                    {renderName(nameB, !!winner && winner.id === nameB?.id)}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
