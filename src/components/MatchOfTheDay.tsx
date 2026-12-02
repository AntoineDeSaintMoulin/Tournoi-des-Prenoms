import React, { useEffect, useState } from 'react';
import { Avatar } from './Avatar';
import confetti from 'canvas-confetti';
import { useTournament } from '../context/TournamentContext';
import { calculateOdds, calculatePotentialPayout, formatOdds, formatPoints } from '../utils/odds';
import { getBetPopularity } from '../utils/popularity';
import { BabyName } from '../types';
import {
  Swords,
  Volume2,
  Heart,
  Coins,
  CheckCircle2,
  Sparkles,
  MessageSquare,
  Send,
  TrendingUp,
  Clock,
  Shield,
  Award,
  ChevronRight,
  Flame,
  Trophy,
  Lock,
} from 'lucide-react';

export const MatchOfTheDay: React.FC = () => {
  const {
    currentDay,
    currentMatchup,
    matchups,
    bets,
    currentUser,
    placeBet,
    changeBet,
    advanceToNextDay,
    comments,
    addComment,
    toggleParentFavorite,
  } = useTournament();

  const [selectedNameId, setSelectedNameId] = useState<string | null>(null);
  const [betAmount, setBetAmount] = useState<number>(100);
  const [customBetInput, setCustomBetInput] = useState<string>('100');
  const [betMessage, setBetMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [commentText, setCommentText] = useState<string>('');
  const [isEditingBet, setIsEditingBet] = useState<boolean>(false);
  // Horloge pour le compte à rebours avant l'ouverture des paris
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

useEffect(() => {
  setSelectedNameId(null);
  setBetMessage(null);
  setIsEditingBet(false);
}, [currentMatchup?.id]);
  
  if (!currentMatchup || !currentMatchup.nameA || !currentMatchup.nameB) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-300 my-8">
        <Trophy className="w-16 h-16 mx-auto text-amber-400 mb-4 animate-bounce" />
        <h2 className="text-2xl font-black text-white mb-2">Grande Finale du Tournoi !</h2>
        <p className="text-sm text-slate-400">Le gagnant officiel du grand tournoi des prénoms va bientôt être couronné.</p>
      </div>
    );
  }

  const nameA = currentMatchup.nameA;
  const nameB = currentMatchup.nameB;

  const { oddsA, oddsB } = calculateOdds(currentMatchup.votesA, currentMatchup.votesB);
  const totalVotes = currentMatchup.votesA + currentMatchup.votesB;
  const percentA = totalVotes > 0 ? Math.round((currentMatchup.votesA / totalVotes) * 100) : 50;
  const percentB = totalVotes > 0 ? 100 - percentA : 50;

  // Audio Speech synthesis function
  const speakName = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'fr-FR';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleQuickPreset = (amount: number) => {
    setBetAmount(amount);
    setCustomBetInput(amount.toString());
  };

  const handleCustomBetChange = (val: string) => {
    setCustomBetInput(val);
    const num = parseInt(val, 10);
    if (!isNaN(num) && num >= 0) {
      setBetAmount(num);
    }
  };

  const myBet = currentUser
    ? bets.find(
        (b) => b.matchupId === currentMatchup.id && b.userId === currentUser.id && b.status === 'active'
      )
    : undefined;
  const isBettingOpen = currentMatchup.status === 'live';
  const showBetForm = isBettingOpen && (!myBet || isEditingBet);
  // Ouverture des paris : 1 match par jour, le match 1 ouvre à minuit dans la nuit du 14 au 15 décembre 2026
  const betDay = new Date(2026, 11, 14 + currentMatchup.dayNumber); // journée de paris
  const eveDay = new Date(2026, 11, 13 + currentMatchup.dayNumber); // veille (début de la nuit d'ouverture)
  const weekday = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long' });
  const dayNum = (d: Date) => (d.getDate() === 1 ? '1er' : String(d.getDate()));
  const month = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'long' });
  const openingNight =
    eveDay.getMonth() === betDay.getMonth()
      ? `${weekday(eveDay)} ${dayNum(eveDay)} au ${weekday(betDay)} ${dayNum(betDay)} ${month(betDay)}`
      : `${weekday(eveDay)} ${dayNum(eveDay)} ${month(eveDay)} au ${weekday(betDay)} ${dayNum(betDay)} ${month(betDay)}`;
  // Ouverture = minuit heure de Paris (23:00 UTC la veille, heure d'hiver)
  const openingAt = Date.UTC(2026, 11, 13 + currentMatchup.dayNumber, 23, 0);
  const isNotYetOpen = !isBettingOpen && currentMatchup.status === 'upcoming';
  const countdown = (() => {
    const ms = openingAt - now;
    if (ms <= 0) return "Ouverture imminente…";
    const totalMin = Math.floor(ms / 60000);
    const d = Math.floor(totalMin / 1440);
    const h = Math.floor((totalMin % 1440) / 60);
    const m = totalMin % 60;
    if (d > 0) return `Ouverture dans ${d} jour${d > 1 ? 's' : ''} et ${h} h`;
    if (h > 0) return `Ouverture dans ${h} h ${String(m).padStart(2, '0')}`;
    return `Ouverture dans ${m} min`;
  })();
  const availablePoints = (currentUser?.points ?? 0) + (isEditingBet && myBet ? myBet.pointsBet : 0);

  const handleStartChangeBet = () => {
    if (!myBet) return;
    setSelectedNameId(myBet.chosenNameId);
    setBetAmount(myBet.pointsBet);
    setCustomBetInput(myBet.pointsBet.toString());
    setBetMessage(null);
    setIsEditingBet(true);
  };

  const handleCancelChangeBet = () => {
    setIsEditingBet(false);
    setSelectedNameId(null);
    setBetMessage(null);
  };

  const handleConfirmBet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNameId) {
      setBetMessage({ type: 'error', text: 'Veuillez sélectionner un prénom sur lequel parier.' });
      return;
    }

    const res = myBet
      ? await changeBet(currentMatchup.id, selectedNameId, betAmount)
      : await placeBet(currentMatchup.id, selectedNameId, betAmount);
    if (res.success) {
      setIsEditingBet(false);
      setBetMessage({ type: 'success', text: res.message });
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.75 },
        colors: ['#ffc61a', '#38bdf8', '#4ade80', '#ffffff'],
      });
      setTimeout(() => setBetMessage(null), 5000);
    } else {
      setBetMessage({ type: 'error', text: res.message || 'Le pari n’a pas pu être enregistré.' });
    }
  };

  const handleAddCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(currentMatchup.id, commentText, selectedNameId || undefined);
    setCommentText('');
  };

  const currentMatchupComments = comments.filter((c) => c.matchupId === currentMatchup.id);

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-8 pb-12">
      {/* Banner Match Header */}
      <div className="relative bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-8 shadow-2xl overflow-hidden">
        {/* Background glow effects */}
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* Top Match Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-xs uppercase px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
              <Flame className="w-4 h-4 fill-slate-950" />
              MATCH DU JOUR #{currentDay}
            </span>
            <span className="hidden sm:inline text-slate-400 text-xs font-semibold">
              Tour {currentMatchup.round} / {Math.max(...matchups.map((m) => m.round))} — Élimination directe
            </span>
          </div>
        </div>

        {/* Match pas encore ouvert : bandeau bien visible */}
        {isNotYetOpen && (
          <div className="relative mb-5 sm:mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-2 border-amber-500/60 flex items-start gap-3 sm:gap-4">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Paris pas encore ouverts
              </div>
              <div className="text-base sm:text-lg font-black text-white leading-snug">
                Le match {currentMatchup.dayNumber} démarre à minuit, dans la nuit du {openingNight}.
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 whitespace-nowrap bg-slate-950/60 border border-amber-500/30 rounded-full px-2.5 py-1">
                <Clock className="w-3.5 h-3.5" />
                {countdown}
              </div>
            </div>
          </div>
        )}

        {/* VERSUS DUAL STAGE */}
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 sm:gap-6 items-center">
          {/* CANDIDATE A */}
          <div
            onClick={() => showBetForm && setSelectedNameId(nameA.id)}
            className={`group relative bg-slate-900/90 border-2 transition-all duration-300 lg:col-span-5 rounded-3xl p-4 sm:p-6 shadow-2xl overflow-hidden ${
              showBetForm ? 'cursor-pointer hover:bg-slate-850' : 'cursor-default'
            } ${
              selectedNameId === nameA.id
                ? 'border-amber-400 bg-amber-500/5 shadow-amber-500/10 ring-2 ring-amber-400/30'
                : showBetForm
                ? 'border-slate-800 hover:border-slate-700'
                : 'border-slate-800'
            }`}
          >
            {/* Seed badge & Parent favorite button */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-amber-400 bg-amber-400/10 px-2.5 py-0.5 rounded-md border border-amber-400/20">
                Tête de série #{nameA.seed}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleParentFavorite(nameA.id);
                }}
                className={`p-1.5 rounded-full border transition-all ${
                  nameA.parentFavorite
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                    : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-rose-400'
                }`}
                title="Coup de cœur des parents"
              >
                <Heart className={`w-4 h-4 ${nameA.parentFavorite ? 'fill-rose-400' : ''}`} />
              </button>
            </div>

            {/* Name Title & Audio button */}
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-2xl sm:text-4xl break-words min-w-0 font-black text-white tracking-tight group-hover:text-amber-300 transition-colors">
                {nameA.name}
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakName(nameA.name);
                }}
                className="p-2 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 rounded-xl transition-all"
                title="Écouter la prononciation"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            {/* Style & Gender Badges */}
            <div className="flex flex-wrap gap-2 mb-4 text-xs font-medium">
              <span className="bg-slate-800 text-slate-300 px-2.5 py-1 rounded-lg border border-slate-700/60">
                {nameA.origin}
              </span>
              <span className="bg-amber-500/10 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-500/20">
                {nameA.style}
              </span>
              <span className="bg-indigo-500/10 text-indigo-300 px-2.5 py-1 rounded-lg border border-indigo-500/20">
                Pop. {getBetPopularity(bets, nameA.id) ?? '—'}/100
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed italic mb-4 sm:mb-6">
              « {nameA.meaning} »
            </p>

            {/* Odds & Pari box */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-800/80">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Cote fixe</div>
                <div className="text-2xl font-black text-emerald-400 font-mono">
                  {formatOdds(oddsA)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Paris cumulés</div>
                <div className="text-sm font-bold text-slate-200">
                  {formatPoints(currentMatchup.votesA)} ({percentA}%)
                </div>
              </div>
            </div>

            {/* Selection indicator */}
            {selectedNameId === nameA.id && (
              <div className="mt-4 bg-amber-500 text-slate-950 font-bold text-xs py-2 rounded-xl text-center flex items-center justify-center gap-1.5 shadow-lg">
                <CheckCircle2 className="w-4 h-4" /> Sélectionné pour pari
              </div>
            )}
          </div>

          {/* VS CENTER BADGE */}
          <div className="lg:col-span-1 flex flex-col items-center justify-center my-2 lg:my-0">
            <div className="w-14 h-14 rounded-full bg-slate-900 border-2 border-amber-500/40 flex items-center justify-center shadow-xl shadow-amber-500/10 relative z-10">
              <Swords className="w-7 h-7 text-amber-400" />
            </div>
            <div className="text-[11px] font-black uppercase text-amber-400 tracking-widest mt-2">
              VS
            </div>
          </div>

          {/* CANDIDATE B */}
          <div
            onClick={() => showBetForm && setSelectedNameId(nameB.id)}
            className={`group relative bg-slate-900/90 border-2 transition-all duration-300 lg:col-span-5 rounded-3xl p-4 sm:p-6 shadow-2xl overflow-hidden ${
              showBetForm ? 'cursor-pointer hover:bg-slate-850' : 'cursor-default'
            } ${
              selectedNameId === nameB.id
                ? 'border-amber-400 bg-amber-500/5 shadow-amber-500/10 ring-2 ring-amber-400/30'
                : showBetForm
                ? 'border-slate-800 hover:border-slate-700'
                : 'border-slate-800'
            }`}
          >
            {/* Seed badge & Parent favorite button */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-amber-400 bg-amber-400/10 px-2.5 py-0.5 rounded-md border border-amber-400/20">
                Tête de série #{nameB.seed}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleParentFavorite(nameB.id);
                }}
                className={`p-1.5 rounded-full border transition-all ${
                  nameB.parentFavorite
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                    : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-rose-400'
                }`}
                title="Coup de cœur des parents"
              >
                <Heart className={`w-4 h-4 ${nameB.parentFavorite ? 'fill-rose-400' : ''}`} />
              </button>
            </div>

            {/* Name Title & Audio button */}
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-2xl sm:text-4xl break-words min-w-0 font-black text-white tracking-tight group-hover:text-amber-300 transition-colors">
                {nameB.name}
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakName(nameB.name);
                }}
                className="p-2 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-300 rounded-xl transition-all"
                title="Écouter la prononciation"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            {/* Style & Gender Badges */}
            <div className="flex flex-wrap gap-2 mb-4 text-xs font-medium">
              <span className="bg-slate-800 text-slate-300 px-2.5 py-1 rounded-lg border border-slate-700/60">
                {nameB.origin}
              </span>
              <span className="bg-amber-500/10 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-500/20">
                {nameB.style}
              </span>
              <span className="bg-indigo-500/10 text-indigo-300 px-2.5 py-1 rounded-lg border border-indigo-500/20">
                Pop. {getBetPopularity(bets, nameB.id) ?? '—'}/100
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed italic mb-4 sm:mb-6">
              « {nameB.meaning} »
            </p>

            {/* Odds & Pari box */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-800/80">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Cote fixe</div>
                <div className="text-2xl font-black text-emerald-400 font-mono">
                  {formatOdds(oddsB)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Paris cumulés</div>
                <div className="text-sm font-bold text-slate-200">
                  {formatPoints(currentMatchup.votesB)} ({percentB}%)
                </div>
              </div>
            </div>

            {/* Selection indicator */}
            {selectedNameId === nameB.id && (
              <div className="mt-4 bg-amber-500 text-slate-950 font-bold text-xs py-2 rounded-xl text-center flex items-center justify-center gap-1.5 shadow-lg">
                <CheckCircle2 className="w-4 h-4" /> Sélectionné pour pari
              </div>
            )}
          </div>
        </div>

        {/* Voting Ratio Visual Bar */}
        <div className="mt-8 pt-6 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 text-xs text-slate-400 mb-2 font-medium">
            <span>
              {nameA.name} : <strong className="text-amber-300">{percentA}% des voix</strong> ({currentMatchup.countA} parieurs)
            </span>
            <span>
              {nameB.name} : <strong className="text-indigo-300">{percentB}% des voix</strong> ({currentMatchup.countB} parieurs)
            </span>
          </div>

          <div className="w-full h-3.5 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800 p-0.5">
            <div
              className="bg-gradient-to-r from-amber-500 to-amber-400 h-full rounded-l-full transition-all duration-500"
              style={{ width: `${percentA}%` }}
            />
            <div
              className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full rounded-r-full transition-all duration-500"
              style={{ width: `${percentB}%` }}
            />
          </div>
        </div>
      </div>

      {/* BETTING SLIP FORM */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Coupon de Pari — Match #{currentDay}</h3>
            <p className="text-xs text-slate-400">
              {isNotYetOpen
                ? 'Le coupon sera disponible dès l’ouverture du match, à minuit.'
                : 'Choisissez un prénom, indiquez votre mise en points et validez votre prono !'}
            </p>
          </div>
        </div>

        {/* Paris pas encore ouverts */}
        {!isBettingOpen && currentMatchup.status === 'upcoming' && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm flex items-center gap-3">
            <Lock className="w-5 h-5 shrink-0 text-amber-400" />
            <span>
              Les paris pour ce match ouvriront <strong>à minuit, dans la nuit du {openingNight}</strong>.
            </span>
          </div>
        )}

        {/* Pari déjà validé */}
        {isBettingOpen && myBet && !isEditingBet && (
          <div className="space-y-4">
            <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">Ton pari est validé :</div>
                  <div className="text-lg font-black text-white">
                    {myBet.chosenName} — <span className="text-amber-300 font-mono">{formatPoints(myBet.pointsBet)}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    Cote {formatOdds(myBet.oddsAtBetTime)} · Gain potentiel {formatPoints(myBet.potentialPayout)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartChangeBet}
                className="px-4 py-2.5 rounded-xl text-sm font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition-all"
              >
                Changer son pari
              </button>
            </div>
            {betMessage && betMessage.text && (
              <div
                className={`p-4 rounded-xl text-xs font-medium ${
                  betMessage.type === 'success'
                    ? 'animate-pop bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
                }`}
              >
                {betMessage.text}
              </div>
            )}
          </div>
        )}

        {/* Form */}
        {showBetForm && (
        <form onSubmit={handleConfirmBet} className="space-y-6">
          {isEditingBet && myBet && (
            <div className="p-3 rounded-xl text-xs bg-amber-500/10 border border-amber-500/30 text-amber-200">
              Modification de ton pari : ton ancienne mise ({formatPoints(myBet.pointsBet)} sur {myBet.chosenName}) sera remboursée puis remplacée par la nouvelle.
            </div>
          )}
          {/* Target Name selector buttons */}
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setSelectedNameId(nameA.id)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                selectedNameId === nameA.id
                  ? 'bg-amber-500/20 border-amber-400 text-white ring-2 ring-amber-400/30'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs text-slate-400 font-semibold mb-1">Parier sur</div>
              <div className="text-lg font-black text-amber-300">{nameA.name}</div>
              <div className="text-xs font-mono text-emerald-400 font-bold">Cote : {formatOdds(oddsA)}</div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedNameId(nameB.id)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                selectedNameId === nameB.id
                  ? 'bg-indigo-500/20 border-indigo-400 text-white ring-2 ring-indigo-400/30'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs text-slate-400 font-semibold mb-1">Parier sur</div>
              <div className="text-lg font-black text-indigo-300">{nameB.name}</div>
              <div className="text-xs font-mono text-emerald-400 font-bold">Cote : {formatOdds(oddsB)}</div>
            </button>
          </div>

          {/* Quick Amount Presets */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
              Montant de la mise (Vos points dispo : {formatPoints(availablePoints)})
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {[50, 100, 250, 500].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickPreset(amt)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    betAmount === amt
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  +{amt} PTS
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleQuickPreset(availablePoints)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30"
              >
                TOUT MISER ({availablePoints} PTS)
              </button>
            </div>

            {/* Custom Input */}
            <div className="relative sm:max-w-xs">
              <input
                type="number"
                min="10"
                max={availablePoints}
                value={customBetInput}
                onChange={(e) => handleCustomBetChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white font-mono font-bold text-base focus:border-amber-400 focus:outline-none"
                placeholder="Montant personnalisé"
              />
              <span className="absolute right-3 top-3.5 text-xs text-amber-400 font-bold">PTS</span>
            </div>
          </div>

          {/* Potential Payout summary */}
          {selectedNameId && betAmount > 0 && (
            <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">Gain Potentiel en cas de victoire :</div>
                <div className="text-xl font-black text-amber-300 font-mono">
                  {calculatePotentialPayout(
                    betAmount,
                    selectedNameId === nameA.id ? oddsA : oddsB
                  )}{' '}
                  PTS
                </div>
              </div>
              <div className="text-right text-xs text-slate-400 font-mono">
                Cote : {formatOdds(selectedNameId === nameA.id ? oddsA : oddsB)}
              </div>
            </div>
          )}

          {/* Feedback messages */}
          {betMessage && betMessage.text && (
            <div
              className={`p-4 rounded-xl text-xs font-medium ${
                betMessage.type === 'success'
                  ? 'animate-pop bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
              }`}
            >
              {betMessage.text}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!selectedNameId || betAmount <= 0}
            className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-base py-4 rounded-2xl shadow-xl shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
          >
            <Coins className="w-5 h-5 fill-slate-950" />
            {isEditingBet ? 'CONFIRMER LE NOUVEAU PARI' : 'CONFIRMER LE PARI'} ({betAmount} PTS)
          </button>
          {isEditingBet && (
            <button
              type="button"
              onClick={handleCancelChangeBet}
              className="w-full text-sm font-semibold text-slate-400 hover:text-slate-200 py-2 transition-all"
            >
              Annuler la modification
            </button>
          )}
        </form>
        )}
      </div>

      {/* COMMUNITY COMMENTS & DEBATE SECTION */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Le Mur des Supporters — Débat du jour</h3>
            <p className="text-xs text-slate-400">
              Mamie, parrain, marraine et amis partagent leur avis sur ce duel !
            </p>
          </div>
        </div>

        {/* Add comment form */}
        <form onSubmit={handleAddCommentSubmit} className="flex gap-2 mb-6">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={`Donnez votre avis au nom de ${currentUser.name}...`}
            className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            className="shrink-0 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 text-sm"
          >
            <Send className="w-4 h-4" /> Poster
          </button>
        </form>

        {/* Comment list */}
        <div className="space-y-4">
          {currentMatchupComments.length === 0 ? (
            <p className="text-xs text-slate-500 italic text-center py-4">
              Aucun commentaire pour le moment. Soyez le premier à soutenir un prénom !
            </p>
          ) : (
            currentMatchupComments.map((c) => (
              <div key={c.id} className="bg-slate-950 border border-slate-800/80 rounded-2xl p-4 flex gap-3">
               <Avatar avatar={c.userAvatar} name={c.userName} className="w-9 h-9 border border-slate-700" />
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-200">{c.userName}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
