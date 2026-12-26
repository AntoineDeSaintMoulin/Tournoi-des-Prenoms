import React, { useMemo } from 'react';
import { useTournament } from '../context/TournamentContext';
import { Bet, User } from '../types';
import { Avatar } from './Avatar';
import { PartyPopper } from 'lucide-react';

interface Award {
  emoji: string;
  title: string;
  description: string;
  winners: User[];
  stat: string;
}

// Minutes écoulées depuis minuit, heure de Paris (les matchs ouvrent et ferment à minuit à Paris)
const parisMinutes = (() => {
  const fmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hour12: false });
  return (ts: number) => {
    const parts = fmt.formatToParts(new Date(ts));
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return h * 60 + m;
  };
})();

const formatTime = (minutes: number) => {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
};

const MIN_BETS = 3;

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Garde les joueurs qui ont la meilleure valeur (ex aequo compris) */
function best(entries: { user: User; value: number }[], direction: 'max' | 'min') {
  if (entries.length === 0) return { winners: [] as User[], value: 0 };
  const target = direction === 'max' ? Math.max(...entries.map((e) => e.value)) : Math.min(...entries.map((e) => e.value));
  return { winners: entries.filter((e) => Math.abs(e.value - target) < 1e-9).map((e) => e.user), value: target };
}

export const FunAwards: React.FC = () => {
  const { users, bets, comments, matchups } = useTournament();

  const awards = useMemo<Award[]>(() => {
    const byUser = new Map<string, User>(users.map((u) => [u.id, u]));
    // Seuls les matchs déjà clôturés comptent (paris terminés, commentaires de ces matchs)
    const closedMatchIds = new Set(matchups.filter((m) => m.status === 'completed').map((m) => m.id));
    const betsByUser = new Map<string, Bet[]>();
    bets.forEach((b) => {
      if (!byUser.has(b.userId)) return;
      if (b.status !== 'won' && b.status !== 'lost') return;
      betsByUser.set(b.userId, [...(betsByUser.get(b.userId) ?? []), b]);
    });
    // Il faut au moins MIN_BETS paris terminés pour décrocher un trophée, quel qu'il soit
    const bettors = [...betsByUser.entries()]
      .filter(([, list]) => list.length >= MIN_BETS)
      .map(([id, list]) => ({ user: byUser.get(id)!, list }));

    const avgStake = bettors.map(({ user, list }) => ({
      user,
      value: list.reduce((s, b) => s + b.pointsBet, 0) / list.length,
    }));
    const avgTime = bettors.map(({ user, list }) => ({
      user,
      value: list.reduce((s, b) => s + parisMinutes(b.timestamp), 0) / list.length,
    }));
    const wins = bettors
      .map(({ user, list }) => ({ user, value: list.filter((b) => b.status === 'won').length }))
      .filter((e) => e.value > 0);
    const losses = bettors
      .map(({ user, list }) => ({ user, value: list.filter((b) => b.status === 'lost').length }))
      .filter((e) => e.value > 0);

    const commentCounts = new Map<string, number>();
    comments.forEach((c) => {
      if (byUser.has(c.userId) && closedMatchIds.has(c.matchupId)) commentCounts.set(c.userId, (commentCounts.get(c.userId) ?? 0) + 1);
    });
    // La Pipelette aussi : réservée aux joueurs qui ont au moins MIN_BETS paris terminés
    const qualified = new Set(bettors.map((b) => b.user.id));
    const talkers = [...commentCounts.entries()]
      .filter(([id]) => qualified.has(id))
      .map(([id, n]) => ({ user: byUser.get(id)!, value: n }));

    const flambeur = best(avgStake, 'max');
    const prudent = best(avgStake, 'min');
    const pipelette = best(talkers, 'max');
    const lastMinute = best(avgTime, 'max');
    const earlyBird = best(avgTime, 'min');
    const irma = best(wins, 'max');
    const felee = best(losses, 'max');

    return [
      {
        emoji: '🎰',
        title: 'La Tête Brûlée',
        description: 'Le parieur qui prend le plus de risques',
        winners: flambeur.winners,
        stat: `${Math.round(flambeur.value)} PTS misés en moyenne par pari`,
      },
      {
        emoji: '🛟',
        title: "L'Assurance Tout Risque",
        description: 'Le parieur qui prend le moins de risques',
        winners: prudent.winners,
        stat: `${Math.round(prudent.value)} PTS misés en moyenne par pari`,
      },
      {
        emoji: '🦜',
        title: 'La Pipelette',
        description: 'Le parieur qui parle le plus dans les commentaires',
        winners: pipelette.winners,
        stat: plural(pipelette.value, 'commentaire', 'commentaires'),
      },
      {
        emoji: '🐇',
        title: 'Le Lapin Blanc',
        description: 'Le parieur qui attend toujours la dernière minute pour parier',
        winners: lastMinute.winners,
        stat: `Parie en moyenne à ${formatTime(lastMinute.value)}`,
      },
      {
        emoji: '🐓',
        title: 'Le Coq du Matin',
        description: 'Le parieur qui parie le plus tôt dans la journée',
        winners: earlyBird.winners,
        stat: `Parie en moyenne à ${formatTime(earlyBird.value)}`,
      },
      {
        emoji: '🔮',
        title: 'Madame Irma',
        description: 'Le parieur qui a le plus de bonnes réponses',
        winners: irma.winners,
        stat: plural(irma.value, 'pari gagné', 'paris gagnés'),
      },
      {
        emoji: '🐈‍⬛',
        title: 'Le Chat Noir',
        description: 'Le parieur qui a le plus de mauvaises réponses',
        winners: felee.winners,
        stat: plural(felee.value, 'pari perdu', 'paris perdus'),
      },
    ];
  }, [users, bets, comments, matchups]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <PartyPopper className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-white">Les Trophées du Tournoi</h3>
          <p className="text-xs text-slate-400">Mis à jour à minuit. Il faut au moins {MIN_BETS} paris terminés pour décrocher un trophée.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {awards.map((a) => (
          <div key={a.title} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="text-3xl leading-none" aria-hidden>
                {a.emoji}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-black text-amber-300">{a.title}</div>
                <div className="text-[11px] text-slate-400 leading-snug">{a.description}</div>
              </div>
            </div>

            {a.winners.length === 0 ? (
              <div className="text-xs text-slate-500 italic mt-auto">À décerner… le trophée attend son champion !</div>
            ) : (
              <div className="mt-auto space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {a.winners.slice(0, 4).map((w) => (
                    <span key={w.id} className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-full pl-1 pr-2.5 py-1">
                      <Avatar avatar={w.avatar} name={w.name} className="w-6 h-6" textClassName="text-xs" />
                      <span className="text-xs font-bold text-white">{w.name}</span>
                    </span>
                  ))}
                  {a.winners.length > 4 && (
                    <span className="text-[11px] text-slate-400">+{a.winners.length - 4} autres</span>
                  )}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {a.stat}
                  {a.winners.length > 1 && ' · ex aequo'}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
