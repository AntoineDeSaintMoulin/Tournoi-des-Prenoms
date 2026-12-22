import React, { useEffect, useRef, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { Shield, Play, Calendar, X, RotateCcw, GitBranch, ChevronDown, Save, Download } from 'lucide-react';
import { exportBetsCsv, exportCommentsCsv, exportFullJson } from '../utils/exports';
import { ProjectedBracket } from './ProjectedBracket';
import { PasswordReset } from './PasswordReset';
import { useBirthDate } from '../utils/useBirthDate';



interface ParentControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ParentControlsModal: React.FC<ParentControlsModalProps> = ({ isOpen, onClose }) => {
  const {
    currentDay,
    currentMatchup,
    matchups,
    names,
    users,
    bets,
    comments,
    advanceToNextDay,
    setParentChoice,
    takeSnapshot,
    resetTournament,
    currentUser,
  } = useTournament();
  const [snapshotMsg, setSnapshotMsg] = useState<string>('');
  const [savingSnapshot, setSavingSnapshot] = useState<boolean>(false);

  const handleSnapshot = async () => {
    setSavingSnapshot(true);
    const res = await takeSnapshot('manuelle (Espace Parents)');
    setSavingSnapshot(false);
    setSnapshotMsg(
      res.success
        ? `Sauvegarde n°${res.id} enregistrée ✓`
        : `Erreur : ${res.message}. Le script supabase/sauvegardes.sql a-t-il été lancé ?`
    );
    setTimeout(() => setSnapshotMsg(''), 6000);
  };

  const [savingChoice, setSavingChoice] = useState<boolean>(false);
  const [choiceMsg, setChoiceMsg] = useState<string>('');
  const [closing, setClosing] = useState<boolean>(false);
  const [showProjection, setShowProjection] = useState<boolean>(false);

  // Repart de zéro à chaque nouveau match
  useEffect(() => {
    setChoiceMsg('');
  }, [currentMatchup?.id]);


  const { birthDate, setBirthDate } = useBirthDate();
  const [birthInput, setBirthInput] = useState('');
  const [birthMsg, setBirthMsg] = useState('');
  useEffect(() => {
    setBirthInput(birthDate ?? '');
  }, [birthDate]);
  const handleSaveBirthDate = async () => {
    if (!birthInput) {
      setBirthMsg('Choisis une date.');
      return;
    }
    const ok = await setBirthDate(birthInput);
    setBirthMsg(ok ? 'Date enregistrée ✓' : 'Erreur : date non enregistrée.');
    setTimeout(() => setBirthMsg(''), 3000);
  };
  
  // Rempart final : même si ce modal est déclenché par erreur, un non-parent ne peut rien y faire.
  if (!isOpen) return null;
  if (!currentUser || currentUser.role !== 'parent') {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center text-slate-100 space-y-3">
          <Shield className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-sm font-bold">Accès réservé aux organisateurs.</p>
          <button
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-white underline"
          >
            Fermer
          </button>
        </div>
      </div>
    );
  }

  // Vainqueur prévu pour minuit : choix manuel d'un parent, sinon le mieux classé
  const isLive = currentMatchup?.status === 'live';
  const nameA = currentMatchup?.nameA ?? null;
  const nameB = currentMatchup?.nameB ?? null;
  const rankedWinner =
    nameA && nameB ? ((nameA.parentRank ?? 999) <= (nameB.parentRank ?? 999) ? nameA : nameB) : null;
  const manualChoice =
    currentMatchup?.parentChoiceId && [nameA?.id, nameB?.id].includes(currentMatchup.parentChoiceId)
      ? currentMatchup.parentChoiceId
      : null;
  const plannedWinnerId = manualChoice ?? rankedWinner?.id ?? null;
  const plannedWinner = [nameA, nameB].find((n) => n?.id === plannedWinnerId) ?? null;

  const handleChooseWinner = async (nameId: string) => {
    if (!currentMatchup || savingChoice) return;
    setSavingChoice(true);
    // Choisir le mieux classé revient à suivre le classement : on efface le choix manuel
    const res = await setParentChoice(currentMatchup.id, nameId === rankedWinner?.id ? null : nameId);
    setSavingChoice(false);
    setChoiceMsg(res.success ? 'Choix enregistré ✓' : `Erreur : ${res.message}`);
    setTimeout(() => setChoiceMsg(''), 3000);
  };

  const handleCloseDay = async () => {
    if (!plannedWinnerId || closing) return;
    if (!confirm(`Clôturer le match maintenant avec ${plannedWinner?.name} vainqueur, sans attendre minuit ?`)) return;
    setClosing(true);
    await advanceToNextDay(plannedWinnerId);
    setClosing(false);
  };
  
  const handleReset = async () => {
    const firstConfirm = confirm(
      '⚠️ Ceci va supprimer TOUS les paris, matchs joués, et remettre tous les joueurs à 1000 points. Les prénoms seront conservés. Continuer ?'
    );
    if (!firstConfirm) return;

    const secondConfirm = confirm(
      'Dernière confirmation : cette action est IRRÉVERSIBLE. Réinitialiser le tournoi maintenant ?'
    );
    if (!secondConfirm) return;

    // Filet de sécurité : photo complète juste avant d'effacer
    const snap = await takeSnapshot('avant réinitialisation');
    if (!snap.success && !confirm("La sauvegarde de sécurité a échoué. Réinitialiser quand même, sans sauvegarde ?")) return;
    await resetTournament();
    alert('Tournoi réinitialisé ! Va dans "Gérer les Prénoms" pour régénérer le tableau des matchs.');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-max-h bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl text-slate-100 flex flex-col overflow-hidden"
      >
        {/* En-tête fixe : la croix reste toujours visible */}
        <div className="shrink-0 flex items-center gap-3 px-5 py-4 sm:px-8 sm:py-5 border-b border-slate-800">
          <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Shield className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-white">Espace Parents</h3>
            <p className="text-xs text-slate-400 truncate">Pilotage du tournoi</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenu qui défile */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-8 space-y-6">
        {/* Date de naissance */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Date de naissance prévue
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="date"
              value={birthInput}
              onChange={(e) => setBirthInput(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-white focus:border-amber-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveBirthDate}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-sm"
            >
              Enregistrer
            </button>
          </div>
          {birthMsg && <p className="text-xs text-emerald-400">{birthMsg}</p>}
        </div>
        {/* Current Day Control */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Match du Jour actuel :
            </span>
            <span className="text-amber-400 font-mono">Jour #{currentDay} / {matchups.length || 63}</span>
          </div>

          {currentMatchup && currentMatchup.nameA && currentMatchup.nameB && (
            <div className="text-xs text-slate-400 bg-slate-900 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
              <span className="font-bold text-white">
                {currentMatchup.nameA.name} VS {currentMatchup.nameB.name}
              </span>
              <span className="text-emerald-400 font-mono">
                {currentMatchup.votesA + currentMatchup.votesB} PTS misés
              </span>
            </div>
          )}

          {/* Avant l'ouverture du tournoi */}
          {!isLive && !matchups.some((m) => m.status === 'completed') && (
            <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl">
              Le tournoi démarre automatiquement le 15 décembre à minuit. Ensuite, chaque soir à minuit, le match du jour
              est clôturé et le suivant s'ouvre.
            </div>
          )}

          {/* Vainqueur du jour : appliqué automatiquement à minuit */}
          {isLive && nameA && nameB && (
            <div className="pt-2 space-y-2">
              <div className="text-[11px] font-bold text-slate-400">
                👑 Vainqueur du jour — appliqué automatiquement à minuit :
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[nameA, nameB].map((n) => (
                  <button
                    key={n.id}
                    onClick={() => handleChooseWinner(n.id)}
                    disabled={savingChoice}
                    className={`border text-xs font-bold py-2.5 rounded-xl transition-all disabled:opacity-60 ${
                      plannedWinnerId === n.id
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-amber-400 hover:text-amber-300'
                    }`}
                  >
                    {n.name}
                    {n.parentRank != null && (
                      <span className="block text-[10px] font-mono opacity-70">classé n°{n.parentRank}</span>
                    )}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-500">
                {manualChoice
                  ? `Choix manuel : ${plannedWinner?.name} gagnera à minuit, même s'il est moins bien classé. Touche ${rankedWinner?.name} pour revenir au classement.`
                  : `Par défaut, le mieux classé gagne. Touche l'autre prénom pour imposer un autre vainqueur avant minuit.`}
              </p>
              {choiceMsg && <p className="text-xs text-emerald-400">{choiceMsg}</p>}
            </div>
          )}

          {isLive && (
            <button
              onClick={handleCloseDay}
              disabled={!plannedWinnerId || closing}
              className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5" />
              {closing ? 'Clôture en cours…' : `Clôturer le Jour #${currentDay} maintenant (sans attendre minuit)`}
            </button>
          )}
        </div>

        {/* Arbre avec les vainqueurs prévus */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl">
          <button
            type="button"
            onClick={() => setShowProjection((v) => !v)}
            className="w-full flex items-center justify-between gap-2 p-4 text-left"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
              <GitBranch className="w-4 h-4 text-amber-400" />
              Arbre avec les gagnants prévus
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showProjection ? 'rotate-180' : ''}`} />
          </button>
          {showProjection && (
            <div className="px-4 pb-4 space-y-3">
              <p className="text-[11px] text-slate-500">
                Visible uniquement dans l'Espace Parents. Matchs joués : vrai résultat. Matchs à venir : ton classement, ou le choix manuel
                du match en cours.
              </p>
              <ProjectedBracket />
            </div>
          )}
        </div>

        {/* Sauvegardes */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
            <Save className="w-4 h-4 text-amber-400" />
            Sauvegardes
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Tous les paris, changements de pari et commentaires sont enregistrés dans un journal, et une sauvegarde complète du
            tournoi est faite chaque soir à 23h55. En cas de problème, on peut reprendre le tournoi là où il en était.
          </p>
          <button
            type="button"
            onClick={handleSnapshot}
            disabled={savingSnapshot}
            className="w-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {savingSnapshot ? 'Sauvegarde…' : 'Faire une sauvegarde maintenant'}
          </button>
          {snapshotMsg && <p className="text-xs text-emerald-400">{snapshotMsg}</p>}

          <div className="text-[11px] font-bold text-slate-400 pt-1">Télécharger une copie sur ton appareil :</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportBetsCsv(bets, users, matchups)}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Paris ({bets.length})
            </button>
            <button
              type="button"
              onClick={() => exportCommentsCsv(comments, matchups)}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Commentaires ({comments.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => exportFullJson({ users, names, matchups, bets, comments })}
            className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Sauvegarde complète (fichier technique)
          </button>
          <p className="text-[10px] text-slate-500">Les fichiers Paris et Commentaires s'ouvrent dans Excel ou Numbers.</p>
        </div>

        {/* Mot de passe oublié */}
        <PasswordReset />

        {/* Zone danger */}
        <div className="border-t border-slate-800 pt-4">
          <button
            onClick={handleReset}
            className="w-full bg-rose-950/40 hover:bg-rose-950/60 border border-rose-800/50 text-rose-300 font-bold text-xs py-3 rounded-xl transition-all flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser tout le tournoi
          </button>
          <p className="text-[10px] text-slate-500 mt-2 text-center">
            Supprime tous les paris et matchs joués. Les prénoms sont conservés.
          </p>
        </div>
        </div>
      </div>
    </div>
  );
};
