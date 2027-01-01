import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Check,
  Play,
  Users,
  Sparkles,
  Flame,
  Shield,
  Clock,
  Zap,
  ArrowLeftRight,
  LogOut,
  Palette,
} from 'lucide-react';
import { ClientGameState, GameMode, RoomSettings, TableTheme } from '../types';

const AVATARS = [
  '😎',
  '🤡',
  '🤪',
  '🤓',
  '🥸',
  '🤠',
  '🥶',
  '🤯',
  '😈',
  '👻',
  '🤖',
  '👽',
  '💀',
  '🎃',
  '🍕',
  '🌮',
];
const AVATAR_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

interface LobbyProps {
  state: ClientGameState | null;
  initialRoomCode: string;
  tableTheme: TableTheme;
  onChangeTheme: (theme: TableTheme) => void;
  onCreateRoom: (name: string, avatar: string, avatarColor: string) => void;
  onJoinRoom: (code: string, name: string, avatar: string, avatarColor: string) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onSwapSeat: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  error: string | null;
}

export const Lobby: React.FC<LobbyProps> = ({
  state,
  initialRoomCode,
  tableTheme,
  onChangeTheme,
  onCreateRoom,
  onJoinRoom,
  onUpdateSettings,
  onSwapSeat,
  onStartGame,
  onLeaveRoom,
  error,
}) => {
  const [name, setName] = useState(() => localStorage.getItem('uno_player_name') || '');
  const [avatar, setAvatar] = useState(() => {
    const saved = localStorage.getItem('uno_player_avatar');
    return saved && AVATARS.includes(saved) ? saved : '😎';
  });
  const [avatarColor, setAvatarColor] = useState(
    () => localStorage.getItem('uno_player_color') || '#ef4444'
  );
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copied, setCopied] = useState(false);

  const persistProfile = () => {
    localStorage.setItem('uno_player_name', name);
    localStorage.setItem('uno_player_avatar', avatar);
    localStorage.setItem('uno_player_color', avatarColor);
  };

  const handleCreate = () => {
    persistProfile();
    onCreateRoom(name || 'Player', avatar, avatarColor);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    persistProfile();
    onJoinRoom(joinCode.trim().toUpperCase(), name || 'Player', avatar, avatarColor);
  };

  const copyInviteLink = async () => {
    if (!state) return;
    const url = `${window.location.origin}/join/${state.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      window.prompt('Copy this invite link:', url);
    }
  };

  // Screen 1: Create or Join
  if (!state) {
    return (
      <div className="min-h-full w-full flex items-center justify-center p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="w-full max-w-md rounded-3xl bg-slate-900/95 md:bg-slate-900/85 md:backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-5 sm:p-8"
        >
          {/* Logo */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center px-5 py-2 rounded-2xl bg-gradient-to-br from-red-500 via-rose-600 to-amber-500 border-2 border-white shadow-lg -rotate-2 mb-3">
              <span className="font-display text-4xl font-bold tracking-tight text-amber-300 drop-shadow-[0_3px_0_rgba(0,0,0,0.75)]">
                UNO!
              </span>
            </div>
            <h1 className="font-display text-xl font-bold text-white">Arcade Tabletop</h1>
            <p className="text-xs text-white/60 mt-1">
              Play live with friends • No paywalls • All modes unlocked
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-400/50 text-red-200 text-xs font-semibold text-center">
              {error}
            </div>
          )}

          {/* Profile */}
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60 mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter nickname..."
                className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-white placeholder-white/40 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60 mb-1.5">
                Avatar & Color
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {AVATARS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setAvatar(em)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition cursor-pointer ${
                      avatar === em
                        ? 'bg-white/25 ring-2 ring-amber-400 scale-110'
                        : 'bg-white/5 hover:bg-white/15'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`w-7 h-7 rounded-full transition cursor-pointer ${
                      avatarColor === c ? 'ring-2 ring-white scale-115' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Join by Code */}
          <form onSubmit={handleJoin} className="space-y-3 mb-4">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE"
                className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-white placeholder-white/40 font-display font-bold tracking-widest uppercase text-center focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-110 disabled:opacity-40 font-display font-bold text-white shadow-lg transition cursor-pointer"
              >
                Join
              </button>
            </div>
          </form>

          <div className="relative flex items-center py-2 mb-4">
            <div className="flex-grow border-t border-white/10" />
            <span className="mx-3 text-[11px] font-bold uppercase text-white/40">or</span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          <button
            type="button"
            onClick={handleCreate}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 hover:brightness-110 font-display font-bold text-lg text-white shadow-lg shadow-emerald-600/30 transition cursor-pointer flex items-center justify-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            Create New Room
          </button>
        </motion.div>
      </div>
    );
  }

  // Screen 2: Room Lobby
  const me = state.players.find((p) => p.id === state.myId);
  const isHost = Boolean(me?.isHost);
  const canStart =
    isHost &&
    (state.settings.mode === '2v2' ? state.players.length === 4 : state.players.length >= 2);

  const modes: { id: GameMode; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'classic',
      label: 'Classic',
      desc: 'Official 108-card rules & +4 Challenge',
      icon: <Shield className="w-4 h-4" />,
    },
    {
      id: 'go_wild',
      label: 'Go Wild',
      desc: '+2/+4 Stacking, Draw Until Play, Discard All',
      icon: <Flame className="w-4 h-4" />,
    },
    {
      id: '2v2',
      label: '2v2 Team',
      desc: '4 players, shared teammate hand & win',
      icon: <Users className="w-4 h-4" />,
    },
  ];

  const themes: { id: TableTheme; label: string; swatch: string }[] = [
    { id: 'royal', label: 'Royal Blue', swatch: 'bg-blue-600' },
    { id: 'teal', label: 'Teal Felt', swatch: 'bg-teal-600' },
    { id: 'emerald', label: 'Emerald', swatch: 'bg-green-600' },
    { id: 'mahogany', label: 'Mahogany', swatch: 'bg-amber-900' },
  ];

  return (
    <div className="min-h-full w-full flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-3xl bg-slate-900/95 md:bg-slate-900/85 md:backdrop-blur-xl border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.7)] p-4 sm:p-7 space-y-5"
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-display font-bold tracking-widest text-lg shadow">
              {state.roomCode}
            </div>
            <button
              onClick={copyInviteLink}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/10">
              <Palette className="w-3.5 h-3.5 text-white/60 mr-1" />
              {themes.map((t) => (
                <button
                  key={t.id}
                  title={t.label}
                  onClick={() => onChangeTheme(t.id)}
                  className={`w-5 h-5 rounded-full ${t.swatch} transition cursor-pointer ${
                    tableTheme === t.id ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
            <button
              onClick={onLeaveRoom}
              className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave
            </button>
          </div>
        </div>

        {error && (
          <div className="px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-400/50 text-red-200 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Players */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                Players ({state.players.length}/10)
              </h2>
              {state.settings.mode === '2v2' && (
                <button
                  onClick={onSwapSeat}
                  className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Swap Seat
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 border-white/50 shadow"
                      style={{
                        background: `linear-gradient(135deg, ${p.avatarColor}, #0f172a)`,
                      }}
                    >
                      {p.avatar}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-white flex items-center gap-1.5">
                        {p.name}
                        {p.id === state.myId && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/80">
                            You
                          </span>
                        )}
                        {p.isHost && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold">
                            HOST
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-white/50">
                        {p.connected ? 'Ready' : 'Reconnecting...'}
                      </div>
                    </div>
                  </div>

                  {state.settings.mode === '2v2' && (
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        p.teamIndex === 0
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                      }`}
                    >
                      Team {p.teamIndex + 1}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Game Modes & House Rules */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-400" />
              Mode & Rules {!isHost && <span className="text-xs font-normal text-white/50">(Host controls)</span>}
            </h2>

            <div className="grid grid-cols-3 gap-2">
              {modes.map((m) => {
                const active = state.settings.mode === m.id;
                return (
                  <button
                    key={m.id}
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ mode: m.id })}
                    className={`p-2.5 rounded-2xl border text-left transition ${
                      active
                        ? 'bg-amber-400/20 border-amber-400 text-white'
                        : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                    } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center gap-1.5 font-display font-bold text-sm mb-1">
                      {m.icon}
                      {m.label}
                    </div>
                    <p className="text-[10px] leading-tight text-white/60">{m.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Toggles */}
            <div className="space-y-2 bg-white/5 rounded-2xl p-3.5 border border-white/10">
              <label className="flex items-center justify-between text-xs sm:text-sm font-semibold text-white/90">
                <span className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-300" />
                  Fast 3-Minute Match Timer
                </span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={state.settings.fast3MinTimer}
                  onChange={(e) => onUpdateSettings({ fast3MinTimer: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between text-xs sm:text-sm font-semibold text-white/90">
                <span>Jump-In (Exact match out of turn)</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={state.settings.jumpIn}
                  onChange={(e) => onUpdateSettings({ jumpIn: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between text-xs sm:text-sm font-semibold text-white/90">
                <span>7-0 Rule (7 swaps, 0 rotates)</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={state.settings.sevenZero}
                  onChange={(e) => onUpdateSettings({ sevenZero: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-white/90 pt-1">
                <span>Turn Timer</span>
                <div className="flex gap-1">
                  {([0, 10, 15, 30] as const).map((sec) => (
                    <button
                      key={sec}
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ turnTimerSeconds: sec })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        state.settings.turnTimerSeconds === sec
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-white/70 hover:bg-white/20'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {sec === 0 ? 'Off' : `${sec}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Start Button */}
        <div className="pt-2">
          {isHost ? (
            <button
              disabled={!canStart}
              onClick={onStartGame}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 hover:brightness-110 disabled:opacity-40 font-display font-bold text-xl text-white shadow-xl shadow-emerald-600/30 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Play className="w-6 h-6 fill-current" />
              {state.settings.mode === '2v2' && state.players.length !== 4
                ? `Need 4 Players for 2v2 (${state.players.length}/4)`
                : state.players.length < 2
                ? 'Waiting for at least 2 players...'
                : 'Start UNO! Match'}
            </button>
          ) : (
            <div className="w-full py-3.5 rounded-2xl bg-white/5 border border-white/10 text-center text-sm font-semibold text-white/70">
              Waiting for host to start the match...
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
