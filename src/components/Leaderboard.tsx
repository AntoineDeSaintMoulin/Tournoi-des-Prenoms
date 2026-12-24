import React, { useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { formatPoints } from '../utils/odds';
import { Avatar } from './Avatar';
import { Trophy, Medal, Award, Coins, Target } from 'lucide-react';
import { FunAwards } from './FunAwards';

export const Leaderboard: React.FC = () => {
  const { users, bets } = useTournament();
  const [sortBy, setSortBy] = useState<'points' | 'rate'>('points');

  // Seuls les paris clôturés comptent : la mise d'un pari en cours est rajoutée au solde
  // et il n'entre pas encore dans le nombre de paris ni le taux de réussite.
  // Les joueurs qui n'ont jamais parié n'apparaissent pas
  const bettorIds = new Set(bets.map((b) => b.userId));
  const rankedUsers = users.filter((u) => bettorIds.has(u.id)).map((u) => {
    const mine = bets.filter((b) => b.userId === u.id);
    const pendingStake = mine.filter((b) => b.status === 'active').reduce((s, b) => s + b.pointsBet, 0);
    const settled = mine.filter((b) => b.status === 'won' || b.status === 'lost');
    return {
      ...u,
      points: u.points + pendingStake,
      totalBetsCount: settled.length,
      winningBetsCount: settled.filter((b) => b.status === 'won').length,
    };
  });
  // % de réussite affiché (arrondi) ; -1 pour ceux qui n'ont encore aucun pari terminé (placés en bas)
  const rateOf = (u: { totalBetsCount: number; winningBetsCount: number }) =>
    u.totalBetsCount > 0 ? Math.round((u.winningBetsCount / u.totalBetsCount) * 100) : -1;

  // Sort users by points descending
  const sortedUsers = rankedUsers.sort((a, b) => b.points - a.points);

  const top1 = sortedUsers[0];
  const top2 = sortedUsers[1];
  const top3 = sortedUsers[2];

  // Tableau : par points, ou par % de réussite (ex aequo : le plus de points passe devant)
  const tableUsers =
    sortBy === 'points' ? sortedUsers : [...sortedUsers].sort((a, b) => rateOf(b) - rateOf(a) || b.points - a.points);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Title Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-8 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-white">Le Podium des Parieurs</h2>
            <p className="text-xs text-slate-400">
              Classement mis à jour à minuit, à la fin de chaque duel.
            </p>
          </div>
        </div>
      </div>

      {/* TOP 3 PODIUM */}
      <div className="hidden md:grid md:grid-cols-3 gap-4 items-end pt-4">
        {/* 2ND PLACE */}
        {top2 && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center relative shadow-xl order-2 md:order-1">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-slate-400 text-slate-950 text-xs font-black px-3 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Medal className="w-3.5 h-3.5" /> 2ÈME PLACE
            </div>
            <Avatar
              avatar={top2.avatar}
              name={top2.name}
              className="w-20 h-20 mx-auto mb-3 border-2 border-slate-400 shadow-md mt-2"
              textClassName="text-4xl"
            />
            <h3 className="text-lg font-bold text-white line-clamp-1">{top2.name}</h3>
            <p className="text-xs text-slate-400 capitalize mb-3">
              {top2.role === 'parent' ? '👑 Organisateurs' : '🎯 Parieur'}
            </p>
            <div className="text-2xl font-black text-amber-300 font-mono">{formatPoints(top2.points)}</div>
          </div>
        )}

        {/* 1ST PLACE */}
        {top1 && (
          <div className="bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-900 border-2 border-amber-400 rounded-3xl p-8 text-center relative shadow-2xl shadow-amber-500/10 order-1 md:order-2 scale-105 z-10">
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 text-xs font-black px-4 py-1 rounded-full shadow-lg flex items-center gap-1.5 uppercase tracking-wider">
              <Trophy className="w-4 h-4 fill-slate-950" /> CHAMPION EN TÊTE
            </div>
            <Avatar
              avatar={top1.avatar}
              name={top1.name}
              className="w-24 h-24 mx-auto mb-3 border-4 border-amber-400 shadow-xl mt-2"
              textClassName="text-5xl"
            />
            <h3 className="text-xl font-black text-white line-clamp-1">{top1.name}</h3>
            <p className="text-xs text-amber-300 font-semibold uppercase tracking-wider mb-4">
              {top1.role === 'parent' ? '👑 Organisateurs' : '🎯 Parieur'}
            </p>
            <div className="text-3xl font-black text-amber-300 font-mono tracking-tight">
              {formatPoints(top1.points)}
            </div>
          </div>
        )}

        {/* 3RD PLACE */}
        {top3 && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center relative shadow-xl order-3">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-amber-700 text-white text-xs font-black px-3 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Award className="w-3.5 h-3.5" /> 3ÈM PLACE
            </div>
            <Avatar
              avatar={top3.avatar}
              name={top3.name}
              className="w-20 h-20 mx-auto mb-3 border-2 border-amber-700 shadow-md mt-2"
              textClassName="text-4xl"
            />
            <h3 className="text-lg font-bold text-white line-clamp-1">{top3.name}</h3>
            <p className="text-xs text-slate-400 capitalize mb-3">
              {top3.role === 'parent' ? '👑 Organisateurs' : '🎯 Parieur'}
            </p>
            <div className="text-2xl font-black text-amber-300 font-mono">{formatPoints(top3.points)}</div>
          </div>
        )}
      </div>

      {/* Trophées fun : sous le podium, au-dessus du classement */}
      <FunAwards />

      {/* FULL LEADERBOARD TABLE */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="font-bold text-xs text-slate-400 uppercase tracking-wider">
            Classement Général ({sortedUsers.length} Parieurs)
          </span>
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800" role="group" aria-label="Trier le classement">
            {[
              { v: 'points' as const, label: 'Points', icon: <Coins className="w-3.5 h-3.5" /> },
              { v: 'rate' as const, label: '% de réussite', icon: <Target className="w-3.5 h-3.5" /> },
            ].map((o) => (
              <button
                key={o.v}
                type="button"
                onClick={() => setSortBy(o.v)}
                aria-pressed={sortBy === o.v}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                  sortBy === o.v ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {o.icon}
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-800">
          {tableUsers.map((user, idx) => {
            const winRate =
              user.totalBetsCount > 0 ? Math.round((user.winningBetsCount / user.totalBetsCount) * 100) : 0;

            return (
              <div
                key={user.id}
                className={`p-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                  idx === 0 ? 'bg-amber-500/5' : 'hover:bg-slate-850'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="w-8 h-8 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center font-black font-mono text-sm text-amber-400">
                    #{idx + 1}
                  </span>
                  <Avatar avatar={user.avatar} name={user.name} className="w-10 h-10 border border-slate-700" textClassName="text-xl" />
                  <div>
                    <div className="font-bold text-white text-sm flex items-center gap-2">
                      {user.name}
                      {idx === 0 && (
                        <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-2 py-0.2 rounded-full">
                          {sortBy === 'points' ? 'LEADER' : 'MEILLEUR %'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {user.totalBetsCount === 0
                        ? 'Aucun pari terminé'
                        : `${user.totalBetsCount} ${user.totalBetsCount > 1 ? 'paris terminés' : 'pari terminé'} • ${winRate}% de réussite`}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-black text-amber-300 font-mono">
                    {formatPoints(user.points)}
                  </div>
                  <div className="text-[11px] text-emerald-400 font-mono">
                    {user.totalWon > 0 ? `+${user.totalWon} PTS remportés` : 'Solde initial'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
