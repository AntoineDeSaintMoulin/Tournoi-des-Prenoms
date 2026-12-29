import React, { useMemo, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { Bet, Matchup, User } from '../types';
import { Avatar } from './Avatar';
import { QuizOverview } from './QuizOverview';
import { formatPoints } from '../utils/odds';
import { CalendarDays, ChevronLeft, ChevronRight, Eye, UserRound } from 'lucide-react';

// Le match du jour N se joue le (14 + N) décembre 2026
const matchDate = (day: number) => new Date(2026, 11, 14 + day);
const dayLabel = (day: number) => {
  const s = matchDate(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const parisTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
});
const parisDateTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const STATUS: Record<Bet['status'], { label: string; cls: string }> = {
  active: { label: 'En cours', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  won: { label: 'Gagné', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  lost: { label: 'Perdu', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  cancelled: { label: 'Annulé', cls: 'bg-slate-700/40 text-slate-400 border-slate-600' },
};

const StatusPill: React.FC<{ status: Bet['status'] }> = ({ status }) => {
  const s = STATUS[status] ?? STATUS.active;
  return <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${s.cls}`}>{s.label}</span>;
};

const duelLabel = (m?: Matchup) => (m ? `${m.nameA?.name ?? '?'} vs ${m.nameB?.name ?? '?'}` : '');

/** Onglet réservé aux parents : les paris de tout le monde, par jour ou par joueur */
export const ParentBets: React.FC = () => {
  const { bets, users, matchups, currentMatchup } = useTournament();
  const [mode, setMode] = useState<'day' | 'player'>('day');

  const sortedMatchups = useMemo(() => [...matchups].sort((a, b) => a.dayNumber - b.dayNumber), [matchups]);
  const matchById = useMemo(() => new Map<number, Matchup>(matchups.map((m) => [m.id, m])), [matchups]);
  const userById = useMemo(() => new Map<string, User>(users.map((u) => [u.id, u])), [users]);
  const bettors = useMemo(
    () => users.filter((u) => u.role !== 'parent').sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [users]
  );

  // ----- Vue par jour -----
  const defaultDay = currentMatchup?.dayNumber ?? sortedMatchups[0]?.dayNumber ?? 1;
  const [day, setDay] = useState<number | null>(null);
  const selectedDay = day ?? defaultDay;
  const dayMatch = sortedMatchups.find((m) => m.dayNumber === selectedDay);
  const minDay = sortedMatchups[0]?.dayNumber ?? 1;
  const maxDay = sortedMatchups[sortedMatchups.length - 1]?.dayNumber ?? 1;

  const dayBets = useMemo(
    () => (dayMatch ? bets.filter((b) => b.matchupId === dayMatch.id).sort((a, b) => a.timestamp - b.timestamp) : []),
    [bets, dayMatch]
  );
  const dayTotals = useMemo(() => {
    const live = dayBets.filter((b) => b.status !== 'cancelled');
    const side = (id?: string) => {
      const list = live.filter((b) => b.chosenNameId === id);
      return { count: list.length, points: list.reduce((s, b) => s + b.pointsBet, 0) };
    };
    return { a: side(dayMatch?.nameA?.id), b: side(dayMatch?.nameB?.id) };
  }, [dayBets, dayMatch]);
  const notYetBet = useMemo(() => {
    const ids = new Set(dayBets.map((b) => b.userId));
    return bettors.filter((u) => !ids.has(u.id));
  }, [dayBets, bettors]);

  // ----- Vue par joueur -----
  const [playerId, setPlayerId] = useState<string>('');
  const selectedPlayerId = playerId || bettors[0]?.id || '';
  const player = userById.get(selectedPlayerId);
  const playerBets = useMemo(
    () =>
      bets
        .filter((b) => b.userId === selectedPlayerId)
        .sort((a, b) => (matchById.get(a.matchupId)?.dayNumber ?? a.dayBet) - (matchById.get(b.matchupId)?.dayNumber ?? b.dayBet)),
    [bets, selectedPlayerId, matchById]
  );
  const playerStats = useMemo(() => {
    const won = playerBets.filter((b) => b.status === 'won');
    const lost = playerBets.filter((b) => b.status === 'lost');
    return {
      total: playerBets.length,
      staked: playerBets.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.pointsBet, 0),
      won: won.length,
      lost: lost.length,
    };
  }, [playerBets]);
  const betCountByUser = useMemo(() => {
    const m = new Map<string, number>();
    bets.forEach((b) => m.set(b.userId, (m.get(b.userId) ?? 0) + 1));
    return m;
  }, [bets]);

  const tabBtn = (value: 'day' | 'player', icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
        mode === value ? 'bg-amber-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-12">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Eye className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-white">Suivi des paris</h2>
            <p className="text-xs text-slate-400">Visible uniquement par les parents. Mis à jour en direct.</p>
          </div>
        </div>
        <div className="flex gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800">
          {tabBtn('day', <CalendarDays className="w-4 h-4" />, 'Par jour')}
          {tabBtn('player', <UserRound className="w-4 h-4" />, 'Par joueur')}
        </div>
      </div>

      <QuizOverview />

      {mode === 'day' && (
        <>
          {/* Sélecteur de jour */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-xl">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Jour précédent"
                disabled={selectedDay <= minDay}
                onClick={() => setDay(selectedDay - 1)}
                className="p-2 rounded-xl bg-slate-800 text-slate-200 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={selectedDay}
                onChange={(e) => setDay(Number(e.target.value))}
                className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              >
                {sortedMatchups.map((m) => (
                  <option key={m.id} value={m.dayNumber}>
                    Match {m.dayNumber} · {duelLabel(m) === '? vs ?' ? 'à déterminer' : duelLabel(m)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Jour suivant"
                disabled={selectedDay >= maxDay}
                onClick={() => setDay(selectedDay + 1)}
                className="p-2 rounded-xl bg-slate-800 text-slate-200 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2 text-center text-xs text-slate-400">
              {dayLabel(selectedDay)}
              {dayMatch?.status === 'live' && <span className="text-emerald-400"> · en cours</span>}
              {dayMatch?.status === 'upcoming' && <span className="text-slate-500"> · pas encore ouvert</span>}
              {dayMatch?.status === 'completed' && <span className="text-slate-500"> · terminé</span>}
            </div>
          </div>

          {/* Totaux par prénom */}
          {dayMatch?.nameA && dayMatch?.nameB && (
            <div className="grid grid-cols-2 gap-3">
              {[
                { n: dayMatch.nameA, t: dayTotals.a },
                { n: dayMatch.nameB, t: dayTotals.b },
              ].map(({ n, t }) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-3 sm:p-4 ${
                    dayMatch.winnerId === n.id ? 'bg-amber-500/10 border-amber-500/50' : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="text-base sm:text-lg font-black text-white truncate">
                    {n.name} {dayMatch.winnerId === n.id && '👑'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {t.count} {t.count > 1 ? 'parieurs' : 'parieur'}
                  </div>
                  <div className="text-sm font-mono font-bold text-amber-300">{formatPoints(t.points)}</div>
                </div>
              ))}
            </div>
          )}

          {/* Liste des paris du jour */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-xl">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 px-1">
              {dayBets.length} {dayBets.length > 1 ? 'paris' : 'pari'}
            </div>
            {dayBets.length === 0 ? (
              <p className="text-sm text-slate-500 italic text-center py-6">Aucun pari pour ce match pour le moment.</p>
            ) : (
              <ul className="space-y-2">
                {dayBets.map((b) => {
                  const u = userById.get(b.userId);
                  return (
                    <li key={b.id} className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5">
                      <Avatar avatar={u?.avatar ?? ''} name={u?.name ?? '?'} className="w-8 h-8" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-white truncate">{u?.name ?? '(joueur supprimé)'}</div>
                        <div className="text-xs text-slate-400 truncate">
                          sur <span className="text-amber-200 font-semibold">{b.chosenName}</span> · à {parisTime.format(b.timestamp)}
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="text-sm font-mono font-bold text-amber-300">{formatPoints(b.pointsBet)}</div>
                        <StatusPill status={b.status} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {dayMatch && dayMatch.status !== 'upcoming' && notYetBet.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 px-1">
                  {dayMatch.status === 'live' ? "N'ont pas encore parié" : "N'ont pas parié"} ({notYetBet.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {notYetBet.map((u) => (
                    <span key={u.id} className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-full pl-1 pr-2.5 py-0.5">
                      <Avatar avatar={u.avatar} name={u.name} className="w-5 h-5" textClassName="text-xs" />
                      <span className="text-[11px] text-slate-300">{u.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {mode === 'player' && (
        <>
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-xl">
            <select
              value={selectedPlayerId}
              onChange={(e) => setPlayerId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            >
              {bettors.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.avatar.startsWith('http') ? '' : `${u.avatar} `}
                  {u.name} ({betCountByUser.get(u.id) ?? 0} {(betCountByUser.get(u.id) ?? 0) > 1 ? 'paris' : 'pari'})
                </option>
              ))}
            </select>

            {player && (
              <div className="mt-3 flex items-center gap-3">
                <Avatar avatar={player.avatar} name={player.name} className="w-12 h-12" textClassName="text-2xl" />
                <div className="min-w-0">
                  <div className="text-lg font-black text-white truncate">{player.name}</div>
                  <div className="text-xs text-amber-300 font-mono font-bold">Solde : {formatPoints(player.points)}</div>
                </div>
              </div>
            )}

            {player && (
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  { v: playerStats.total, l: 'paris' },
                  { v: formatPoints(playerStats.staked), l: 'misés' },
                  { v: playerStats.won, l: 'gagnés' },
                  { v: playerStats.lost, l: 'perdus' },
                ].map((s) => (
                  <div key={s.l} className="bg-slate-950 border border-slate-800 rounded-xl py-2 px-1">
                    <div className="text-xs sm:text-sm font-black text-white truncate">{s.v}</div>
                    <div className="text-[10px] text-slate-400">{s.l}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-xl">
            {playerBets.length === 0 ? (
              <p className="text-sm text-slate-500 italic text-center py-6">
                {bettors.length === 0 ? 'Aucun joueur inscrit.' : "Ce joueur n'a encore fait aucun pari."}
              </p>
            ) : (
              <ul className="space-y-2">
                {playerBets.map((b) => {
                  const m = matchById.get(b.matchupId);
                  return (
                    <li key={b.id} className="bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-slate-400 truncate">
                          Match {m?.dayNumber ?? b.dayBet} · {duelLabel(m)}
                        </div>
                        <StatusPill status={b.status} />
                      </div>
                      <div className="flex items-end justify-between gap-2 mt-1">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-amber-200 truncate">
                            {b.chosenName}
                            {m?.winnerId && m.winnerId === b.chosenNameId && ' 👑'}
                          </div>
                          <div className="text-[11px] text-slate-500">Parié le {parisDateTime.format(b.timestamp)}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-mono font-bold text-amber-300">{formatPoints(b.pointsBet)}</div>
                          {b.status === 'won' && b.payoutAmount != null && (
                            <div className="text-[11px] font-mono text-emerald-400">+{formatPoints(b.payoutAmount)}</div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
};
