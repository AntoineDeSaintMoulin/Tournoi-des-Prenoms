import React from 'react';
import { BookOpen, CalendarClock, Coins, Crown, Pencil, Trophy, Users, Swords, MessageSquare, Pizza, Drama } from 'lucide-react';

// La règle du quiz reste une surprise : elle n'apparaît qu'à partir du 31 décembre (heure de Paris)
const quizRevealed = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) >= '2026-12-31';

const RuleCard: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
        {icon}
      </div>
      <h3 className="text-base sm:text-lg font-bold text-white">{title}</h3>
    </div>
    <div className="text-sm text-slate-300 leading-relaxed space-y-2">{children}</div>
  </div>
);

export const GameRules: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5 pb-12">
    {/* En-tête */}
    <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-8 shadow-2xl">
      <div className="flex items-center gap-3 mb-3">
        <BookOpen className="w-7 h-7 text-amber-400 shrink-0" />
        <h2 className="text-2xl sm:text-3xl font-black text-white">Règles du jeu</h2>
      </div>
      <p className="text-sm text-slate-300 leading-relaxed">
        32 prénoms s'affrontent en duels à élimination directe pour devenir le prénom du bébé. Chaque jour, un duel. À toi de
        deviner lequel des deux prénoms les futurs parents vont garder, et de miser tes points en conséquence !
      </p>
    </div>

    <RuleCard icon={<Swords className="w-5 h-5" />} title="Le tournoi">
      <p>
        Les 32 prénoms sont répartis dans un tableau, comme un tournoi de tennis : 16es de finale, 8es, quarts, demies, puis
        la grande finale. À chaque duel, un seul prénom passe au tour suivant.
      </p>
      <p>
        <strong className="text-amber-300">Ce sont les futurs parents qui choisissent le gagnant de chaque duel.</strong>{' '}
        Les paris ne changent pas le résultat : ils servent à deviner le choix des parents.
      </p>
      <p>L'onglet « Arbre du Tournoi » montre tous les duels, les résultats déjà connus et ceux à venir.</p>
    </RuleCard>

    <RuleCard icon={<CalendarClock className="w-5 h-5" />} title="Le calendrier : un duel par jour">
      <p>
        Le premier duel ouvre <strong className="text-white">à minuit, dans la nuit du lundi 14 au mardi 15 décembre</strong>.
      </p>
      <p>
        Chaque duel est ouvert aux paris pendant une journée entière, de minuit à minuit. À minuit, le duel du jour se
        termine, le gagnant est annoncé, les gains sont versés et le duel suivant s'ouvre aussitôt.
      </p>
      <p>
        Il y a 31 duels au total. La grande finale se joue le jeudi 14 janvier, et le prénom gagnant est révélé{' '}
        <strong className="text-white">à minuit, dans la nuit du 14 au 15 janvier</strong>.
      </p>
    </RuleCard>

    <RuleCard icon={<Coins className="w-5 h-5" />} title="Les paris">
      <p>
        Chaque joueur commence avec <strong className="text-amber-300">1 000 points</strong>. Il n'y a pas de recharge : gère
        bien ton capital jusqu'à la finale !
      </p>
      <p>
        Sur le « Match du Jour », choisis un des deux prénoms et la mise de ton choix, dans la limite de ton solde. Tu peux
        faire <strong className="text-white">un pari par duel</strong>.
      </p>
      <p>La mise est retirée de ton solde dès que tu valides ton pari.</p>
    </RuleCard>

    <RuleCard icon={<Crown className="w-5 h-5" />} title="Les gains : cote fixe de 1,85">
      <p>
        Tous les paris ont la même cote : <strong className="text-amber-300">1,85</strong>, quel que soit le prénom choisi et
        quel que soit le nombre de joueurs qui ont parié dessus.
      </p>
      <ul className="list-disc pl-5 space-y-1">
        <li>
          <strong className="text-emerald-300">Pari gagné</strong> : tu récupères ta mise × 1,85. Exemple : 100 points misés
          rapportent 185 points (ta mise + 85 de bénéfice).
        </li>
        <li>
          <strong className="text-rose-300">Pari perdu</strong> : ta mise est perdue.
        </li>
      </ul>
      <p>Les gains sont versés automatiquement à minuit, à la fin du duel.</p>
    </RuleCard>

    <RuleCard icon={<Pencil className="w-5 h-5" />} title="Changer d'avis">
      <p>
        Tu peux modifier ton pari (prénom et mise) tant que le duel n'est pas terminé, donc jusqu'à minuit : bouton « Changer
        son pari » sur le Match du Jour, ou le petit crayon dans « Mon Solde ».
      </p>
      <p>Ton ancienne mise t'est rendue et remplacée par la nouvelle.</p>
    </RuleCard>

    {quizRevealed() && (
      <RuleCard icon={<Drama className="w-5 h-5" />} title="Le quiz des 8es de finale et le vol">
        <p>
          Le 31 décembre, au début des 8es de finale, un quiz de 5 questions sur Antoine & Mathilde s'ouvre à la connexion.
          Une seule tentative !
        </p>
        <p>
          Tout bon ? Tu peux <strong className="text-white">voler 500 points</strong> au joueur de ton choix (ou tout ce qu'il a
          s'il en a moins). Le vol est immédiat, et ta victime saura que c'est toi.
        </p>
        <p>Les mises en cours sont protégées : seuls les points disponibles peuvent être volés. Quiz et vol possibles le 31 décembre uniquement.</p>
      </RuleCard>
    )}

    <RuleCard icon={<Users className="w-5 h-5" />} title="Le classement">
      <p>
        Les joueurs sont classés selon leur nombre de points. Celui qui a le plus de points à la fin du tournoi remporte le
        classement des parieurs !
      </p>
      <p>Touche « Mon Solde » en haut de l'écran pour voir ton solde et l'historique de tes paris.</p>
    </RuleCard>

    <RuleCard icon={<Pizza className="w-5 h-5" />} title="Les récompenses">
      <p>
        🏆 <strong className="text-amber-300">Le premier du classement</strong> à la fin du tournoi est invité à une{' '}
        <strong className="text-white">Piola Pizza</strong> avec Mathilde et Antoine !
      </p>
      <p>
        🍼 <strong className="text-rose-300">Le dernier du classement</strong> aura pour mission de s'occuper du petit
        pendant que Mathilde, Antoine et le grand gagnant dégustent leur pizza. 😇
      </p>
    </RuleCard>

    <RuleCard icon={<MessageSquare className="w-5 h-5" />} title="Le mur des supporters">
      <p>
        Sous chaque Match du Jour, tu peux laisser un commentaire pour défendre ton prénom préféré. Les parents les lisent
        peut-être… 😉
      </p>
    </RuleCard>

    <div className="flex items-center justify-center gap-2 text-xs text-slate-500 pt-2">
      <Trophy className="w-4 h-4 text-amber-400" />
      Bonne chance à tous !
    </div>
  </div>
);
