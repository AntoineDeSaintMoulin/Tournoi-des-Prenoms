import { BabyName, Bet, Comment, Matchup, User } from '../types';

// Téléchargement d'un fichier généré dans le navigateur
function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// CSV au format Excel français : séparateur « ; », BOM pour les accents
function toCsv(rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
}

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', 'h');
const frDate = (ts: number) => new Date(ts).toLocaleString('fr-FR');
const num = (n: number | undefined | null) => (n == null ? '' : String(n).replace('.', ','));

const STATUS: Record<string, string> = { active: 'En cours', won: 'Gagné', lost: 'Perdu' };

function duel(m: Matchup | undefined) {
  return m ? `${m.nameA?.name ?? '?'} vs ${m.nameB?.name ?? '?'}` : '';
}

export function exportBetsCsv(bets: Bet[], users: User[], matchups: Matchup[]) {
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const matchById = new Map(matchups.map((m) => [m.id, m]));
  const rows = [...bets]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((b) => {
      const m = matchById.get(b.matchupId);
      return [
        frDate(b.timestamp),
        userName.get(b.userId) ?? '(joueur supprimé)',
        m?.dayNumber ?? b.dayBet,
        duel(m),
        b.chosenName,
        num(b.pointsBet),
        num(b.oddsAtBetTime),
        num(b.potentialPayout),
        STATUS[b.status] ?? b.status,
        num(b.payoutAmount),
      ];
    });
  download(
    `tournoi-paris_${stamp()}.csv`,
    toCsv([['Date', 'Joueur', 'Match n°', 'Duel', 'Prénom choisi', 'Mise', 'Cote', 'Gain potentiel', 'Statut', 'Gain versé'], ...rows]),
    'text/csv;charset=utf-8'
  );
}

export function exportCommentsCsv(comments: Comment[], matchups: Matchup[]) {
  const matchById = new Map(matchups.map((m) => [m.id, m]));
  const rows = [...comments]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((c) => {
      const m = matchById.get(c.matchupId);
      return [frDate(c.timestamp), c.userName, m?.dayNumber ?? '', duel(m), c.text];
    });
  download(
    `tournoi-commentaires_${stamp()}.csv`,
    toCsv([['Date', 'Joueur', 'Match n°', 'Duel', 'Commentaire'], ...rows]),
    'text/csv;charset=utf-8'
  );
}

export function exportFullJson(data: {
  users: User[];
  names: BabyName[];
  matchups: Matchup[];
  bets: Bet[];
  comments: Comment[];
}) {
  const payload = {
    exported_at: new Date().toISOString(),
    users: data.users,
    baby_names: data.names,
    matchups: data.matchups.map((m) => ({ ...m, nameA: m.nameA?.id ?? null, nameB: m.nameB?.id ?? null })),
    bets: data.bets,
    comments: data.comments,
  };
  download(`tournoi-sauvegarde-complete_${stamp()}.json`, JSON.stringify(payload, null, 2), 'application/json');
}
