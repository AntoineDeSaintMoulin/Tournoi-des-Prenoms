import React, { useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { supabase } from '../lib/supabase';
import { hashPassword } from '../utils/password';
import { Eye, EyeOff, KeyRound } from 'lucide-react';

/** Espace Parents : remplacer le mot de passe oublié d'un joueur (points et paris inchangés) */
export const PasswordReset: React.FC = () => {
  const { users } = useTournament();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const sortedUsers = [...users].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const target = users.find((u) => u.id === userId);

  const handleReset = async () => {
    setMessage(null);
    if (!target) return setMessage({ ok: false, text: 'Choisis un joueur.' });
    if (password.length < 4) return setMessage({ ok: false, text: 'Le mot de passe doit faire au moins 4 caractères.' });
    if (!window.confirm(`Remplacer le mot de passe de ${target.name} par « ${password} » ?`)) return;

    setSaving(true);
    const passwordHash = await hashPassword(password);
    const { data, error } = await supabase
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', target.id)
      .select('id');
    setSaving(false);

    if (error || !data || data.length === 0) {
      setMessage({ ok: false, text: `Le changement n'a pas pu être enregistré${error ? ` : ${error.message}` : ''}.` });
      return;
    }
    setMessage({ ok: true, text: `✓ ${target.name} peut se reconnecter avec le mot de passe « ${password} ».` });
    setPassword('');
  };

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
        <KeyRound className="w-4 h-4 text-amber-400" />
        Mot de passe oublié
      </div>
      <p className="text-[11px] text-slate-500 leading-relaxed">
        Les mots de passe ne peuvent pas être retrouvés, mais tu peux en donner un nouveau à un joueur. Ses points et ses
        paris ne changent pas.
      </p>

      <select
        value={userId}
        onChange={(e) => {
          setUserId(e.target.value);
          setMessage(null);
        }}
        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
      >
        <option value="">Choisir un joueur…</option>
        {sortedUsers.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>

      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nouveau mot de passe"
          autoComplete="off"
          className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-3 pr-10 py-2 text-sm text-white placeholder:text-slate-500"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      <button
        type="button"
        onClick={handleReset}
        disabled={saving}
        className="w-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <KeyRound className="w-3.5 h-3.5" />
        {saving ? 'Enregistrement…' : 'Changer le mot de passe'}
      </button>
      {message && <p className={`text-xs ${message.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{message.text}</p>}
    </div>
  );
};
