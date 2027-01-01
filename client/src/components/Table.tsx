import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  VolumeX,
  MessageSquare,
  Copy,
  Check,
  LogOut,
  Clock,
  RotateCw,
  RotateCcw,
  Layers,
  Send,
  X,
  AlertTriangle,
  Palette,
  ArrowLeftRight,
  Smile,
} from 'lucide-react';
import {
  Card,
  CardColor,
  ChatMessage,
  ClientGameState,
  PlayerPublic,
  ReactionEvent,
  TableTheme,
} from '../types';
import { UnoCard } from './Card';
import { ColorPicker } from './ColorPicker';
import { soundEngine } from '../utils/sounds';

const QUICK_REACTIONS = ['😂', '😭', '😡', '😱', '👏', 'Hurry up!', 'Oops!', 'GG!'];

const ACTIVE_COLOR_STYLES: Record<
  CardColor,
  { ring: string; glow: string; bg: string; label: string }
> = {
  red: {
    ring: 'border-rose-400/80 shadow-rose-500/40',
    glow: 'shadow-[0_0_24px_rgba(230,32,32,0.7)] ring-2 ring-rose-400/80',
    bg: 'bg-[#E62020]',
    label: 'Red',
  },
  blue: {
    ring: 'border-sky-400/80 shadow-sky-500/40',
    glow: 'shadow-[0_0_24px_rgba(0,102,204,0.7)] ring-2 ring-sky-400/80',
    bg: 'bg-[#0066CC]',
    label: 'Blue',
  },
  green: {
    ring: 'border-emerald-400/80 shadow-emerald-500/40',
    glow: 'shadow-[0_0_24px_rgba(30,158,62,0.7)] ring-2 ring-emerald-400/80',
    bg: 'bg-[#1E9E3E]',
    label: 'Green',
  },
  yellow: {
    ring: 'border-amber-300/90 shadow-amber-400/40',
    glow: 'shadow-[0_0_24px_rgba(255,210,0,0.7)] ring-2 ring-amber-300/80',
    bg: 'bg-[#FFD200]',
    label: 'Yellow',
  },
};

interface TableProps {
  state: ClientGameState;
  tableTheme: TableTheme;
  onChangeTheme: (theme: TableTheme) => void;
  muted: boolean;
  onToggleMute: () => void;
  reactions: ReactionEvent[];
  chatMessages: ChatMessage[];
  shuffleKey?: number;
  lastActionPlayerId?: string | null;
  skippedPlayerId?: string | null;
  unoBurstPlayerId?: string | null;
  onPlayCard: (cardId: string, chosenColor?: CardColor, discardAll?: boolean) => void;
  onDrawCard: () => void;
  onPlayDrawnCard: (play: boolean, chosenColor?: CardColor) => void;
  onCallUno: () => void;
  onCatchUno: (targetPlayerId: string) => void;
  onRespondChallenge: (challenge: boolean) => void;
  onChooseSwapTarget: (targetPlayerId: string) => void;
  onSendReaction: (content: string) => void;
  onSendChat: (message: string) => void;
  onLeave: () => void;
}

function isPlayableClient(card: Card, state: ClientGameState): boolean {
  const top = state.discardPile[state.discardPile.length - 1];
  if (!top) return false;
  const isMyTurn = state.currentTurnPlayerId === state.myId;

  if (!isMyTurn) {
    if (state.settings.jumpIn && state.pendingDrawStack === 0) {
      return card.color === top.color && card.value === top.value;
    }
    return false;
  }

  if (state.pendingChallenge || state.pendingSwapChoice || state.pendingDrawnPlay) {
    return false;
  }

  if (state.pendingDrawStack > 0) {
    if (!state.settings.stacking) return false;
    if (state.pendingDrawType === 'draw2' && card.value === 'draw2') return true;
    if (state.pendingDrawType === 'wild4' && card.value === 'wild4') return true;
    return false;
  }

  if (card.color === 'wild') return true;
  if (card.color === state.activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

function getTimerColor(remainingSec: number): string {
  if (remainingSec <= 3) return '#ef4444';
  if (remainingSec <= 5) return '#facc15';
  return '#22c55e';
}

/* Isolated 3-min match countdown so Table doesn't re-render every second */
const MatchCountdownBadge: React.FC<{ matchExpiresAt: number }> = React.memo(({ matchExpiresAt }) => {
  const [sec, setSec] = useState(() => Math.max(0, Math.ceil((matchExpiresAt - Date.now()) / 1000)));

  useEffect(() => {
    const update = () => setSec(Math.max(0, Math.ceil((matchExpiresAt - Date.now()) / 1000)));
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [matchExpiresAt]);

  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return (
    <span className="px-2 py-1 rounded-lg bg-rose-500/90 text-white font-display font-bold text-xs flex items-center gap-1 animate-pulse">
      <Clock className="w-3.5 h-3.5" />
      {m}:{s.toString().padStart(2, '0')}
    </span>
  );
});

/* Isolated turn timer ring & sound ticker */
const TurnTimerRing: React.FC<{
  turnExpiresAt: number;
  turnTimerSeconds: number;
  playSound?: boolean;
}> = React.memo(({ turnExpiresAt, turnTimerSeconds, playSound = false }) => {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, (turnExpiresAt - Date.now()) / 1000)
  );
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(0, (turnExpiresAt - Date.now()) / 1000);
      setRemaining(rem);
      if (playSound) {
        const ceilSec = Math.ceil(rem);
        if (ceilSec >= 1 && ceilSec <= 3 && lastTickRef.current !== ceilSec) {
          lastTickRef.current = ceilSec;
          soundEngine.playTimerTick(true);
        } else if (ceilSec > 3) {
          lastTickRef.current = null;
        }
      }
    };
    tick();
    const id = setInterval(tick, 150);
    return () => clearInterval(id);
  }, [turnExpiresAt, playSound]);

  const progress = Math.min(1, remaining / turnTimerSeconds);
  const color = getTimerColor(remaining);

  return (
    <svg
      className={`absolute inset-0 w-full h-full -rotate-90 pointer-events-none ${
        remaining <= 3 ? 'animate-pulse' : ''
      }`}
      viewBox="0 0 36 36"
    >
      <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="3.2" />
      <circle
        cx="18"
        cy="18"
        r="16"
        fill="none"
        stroke={color}
        strokeWidth="3.2"
        strokeDasharray={100.5}
        strokeDashoffset={100.5 * (1 - progress)}
        strokeLinecap="round"
      />
    </svg>
  );
});

/* Isolated local turn pill with countdown */
const LocalTurnPill: React.FC<{
  turnExpiresAt: number | null;
  turnTimerSeconds: number;
  pendingDrawStack: number;
  isMyTurn: boolean;
  activePlayerName: string;
}> = React.memo(({ turnExpiresAt, turnTimerSeconds, pendingDrawStack, isMyTurn, activePlayerName }) => {
  const [rem, setRem] = useState(turnTimerSeconds);

  useEffect(() => {
    if (!isMyTurn || !turnExpiresAt || turnTimerSeconds === 0) return;
    const tick = () => setRem(Math.max(0, Math.ceil((turnExpiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [isMyTurn, turnExpiresAt, turnTimerSeconds]);

  if (!isMyTurn) {
    return (
      <span className="px-3 py-1 rounded-full bg-slate-950/65 text-white/75 text-xs font-bold">
        Waiting for {activePlayerName}...
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-950/80 border border-amber-300/60 shadow-lg text-xs font-bold">
      <span className="font-display font-bold text-amber-300">
        YOUR TURN{' '}
        {pendingDrawStack > 0
          ? `(Stack or Draw +${pendingDrawStack})`
          : turnTimerSeconds > 0
          ? `• ${rem}s`
          : ''}
      </span>
    </div>
  );
});

/* Memoized Opponent Seat */
const OpponentSeat: React.FC<{
  player: PlayerPublic;
  isTurn: boolean;
  isCatchable: boolean;
  isSkipped: boolean;
  isUnoBurst: boolean;
  isBouncing: boolean;
  turnExpiresAt: number | null;
  turnTimerSeconds: number;
  is2v2: boolean;
  reaction?: ReactionEvent;
  onCatchUno: (id: string) => void;
}> = React.memo(
  ({
    player,
    isTurn,
    isCatchable,
    isSkipped,
    isUnoBurst,
    isBouncing,
    turnExpiresAt,
    turnTimerSeconds,
    is2v2,
    reaction,
    onCatchUno,
  }) => {
    const [visibleReaction, setVisibleReaction] = useState<ReactionEvent | null>(null);

    useEffect(() => {
      if (!reaction) return;
      setVisibleReaction(reaction);
      const t = window.setTimeout(() => setVisibleReaction(null), 3000);
      return () => window.clearTimeout(t);
    }, [reaction]);

    return (
      <div className="relative flex flex-col items-center">
        <AnimatePresence>
          {visibleReaction && (
            <motion.div
              key={visibleReaction.id}
              initial={{ opacity: 0, y: 8, scale: 0.6 }}
              animate={{ opacity: 1, y: -6, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.8 }}
              className="absolute -top-8 z-30 px-2 py-0.5 rounded-2xl bg-white text-slate-900 font-bold text-xs shadow-lg whitespace-nowrap border border-slate-200"
            >
              {visibleReaction.content}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isSkipped && (
            <motion.div
              initial={{ scale: 2, opacity: 0, rotate: -20 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="absolute -top-3 z-30 w-9 h-9 rounded-full bg-rose-600 border-2 border-white shadow-xl flex items-center justify-center text-white font-display font-bold text-base pointer-events-none"
            >
              ⊘
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isUnoBurst && (
            <motion.div
              initial={{ scale: 0.5, opacity: 1 }}
              animate={{ scale: 1.6, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75 }}
              className="absolute inset-0 rounded-2xl border-4 border-amber-300 pointer-events-none z-20"
            />
          )}
        </AnimatePresence>

        <motion.div
          animate={
            isBouncing
              ? { y: [0, -7, 0], scale: [1, 1.08, 1] }
              : isTurn
              ? { scale: 1.05 }
              : { scale: 1 }
          }
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          className={`relative flex items-center gap-1.5 sm:gap-2 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-2xl md:backdrop-blur-md border transition ${
            isTurn
              ? 'bg-slate-900/85 border-amber-300/85'
              : 'bg-slate-950/65 border-white/15'
          }`}
        >
          {isTurn && (
            <motion.div
              layoutId="active-turn-spotlight"
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="absolute -inset-1 rounded-[18px] border-2 border-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.5)] pointer-events-none"
            />
          )}

          <div className="relative w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
            {isTurn && turnTimerSeconds > 0 && turnExpiresAt && (
              <TurnTimerRing
                turnExpiresAt={turnExpiresAt}
                turnTimerSeconds={turnTimerSeconds}
                playSound
              />
            )}
            <div
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-sm sm:text-lg border-2 border-white/80 shadow"
              style={{ background: `linear-gradient(135deg, ${player.avatarColor}, #0f172a)` }}
            >
              {player.avatar}
            </div>
          </div>

          <div className="text-left min-w-0">
            <div className="text-[11px] sm:text-sm font-bold text-white leading-tight max-w-[64px] sm:max-w-[82px] truncate flex items-center gap-1">
              {player.name}
              {!player.connected && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-[10px] sm:text-[11px] font-display font-bold px-1.5 rounded bg-white/15 text-amber-200">
                {player.cardCount}
              </span>
              {player.hasCalledUno && (
                <span className="text-[9px] sm:text-[10px] font-display font-bold px-1 rounded bg-red-600 text-white animate-pulse">
                  UNO!
                </span>
              )}
              {is2v2 && (
                <span
                  className={`text-[9px] font-bold px-1 rounded ${
                    player.teamIndex === 0 ? 'bg-sky-500/40 text-sky-200' : 'bg-rose-500/40 text-rose-200'
                  }`}
                >
                  T{player.teamIndex + 1}
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {isCatchable && (
          <motion.button
            initial={{ scale: 0.7 }}
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ repeat: Infinity, duration: 0.9 }}
            onClick={() => onCatchUno(player.id)}
            className="mt-1 px-3 py-1 rounded-full bg-rose-600 active:scale-95 text-white font-display font-bold text-xs shadow-lg border border-white cursor-pointer"
          >
            CATCH! (+2)
          </motion.button>
        )}
      </div>
    );
  }
);

export const Table: React.FC<TableProps> = ({
  state,
  tableTheme,
  onChangeTheme,
  muted,
  onToggleMute,
  reactions,
  chatMessages,
  shuffleKey = 0,
  lastActionPlayerId = null,
  skippedPlayerId = null,
  unoBurstPlayerId = null,
  onPlayCard,
  onDrawCard,
  onPlayDrawnCard,
  onCallUno,
  onCatchUno,
  onRespondChallenge,
  onChooseSwapTarget,
  onSendReaction,
  onSendChat,
  onLeave,
}) => {
  const [pendingWildCard, setPendingWildCard] = useState<{
    cardId: string;
    isDrawnCard?: boolean;
  } | null>(null);
  const [discardAllArmed, setDiscardAllArmed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatMessages.length);
  }, [chatOpen, chatMessages.length]);

  const unreadCount = chatOpen ? 0 : Math.max(0, chatMessages.length - lastSeenChatCount);

  const me = state.players.find((p) => p.id === state.myId);
  const isMyTurn = state.currentTurnPlayerId === state.myId;
  const canPlayAny = state.hand.some((c) => isPlayableClient(c, state));

  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === state.myId);
    if (myIdx === -1) return state.players;
    const list: PlayerPublic[] = [];
    for (let i = 1; i < state.players.length; i++) {
      list.push(state.players[(myIdx + i) % state.players.length]);
    }
    return list;
  }, [state.players, state.myId]);

  const stackedDrawCount = useMemo(() => {
    if (state.pendingDrawStack <= 0 || !state.pendingDrawType) return 0;
    let count = 0;
    for (let i = state.discardPile.length - 1; i >= 0; i--) {
      if (state.discardPile[i].value === state.pendingDrawType) {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }, [state.discardPile, state.pendingDrawStack, state.pendingDrawType]);

  const handleCardClick = (card: Card) => {
    if (!isPlayableClient(card, state)) return;
    if (card.value === 'wild' || card.value === 'wild4') {
      setPendingWildCard({ cardId: card.id });
      return;
    }
    onPlayCard(card.id, undefined, discardAllArmed);
    setDiscardAllArmed(false);
  };

  const handleColorSelected = (color: CardColor) => {
    if (!pendingWildCard) return;
    if (pendingWildCard.isDrawnCard) {
      onPlayDrawnCard(true, color);
    } else {
      onPlayCard(pendingWildCard.cardId, color, false);
    }
    setPendingWildCard(null);
  };

  const copyInvite = async () => {
    const url = `${window.location.origin}/join/${state.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const colorStyle = ACTIVE_COLOR_STYLES[state.activeColor];
  const showUnoButton =
    me &&
    ((state.hand.length === 2 && isMyTurn && canPlayAny) ||
      (state.hand.length === 1 && !me.hasCalledUno));

  const themes: TableTheme[] = ['royal', 'teal', 'emerald', 'mahogany'];
  const cycleTheme = () => {
    const next = themes[(themes.indexOf(tableTheme) + 1) % themes.length];
    onChangeTheme(next);
  };

  const activePlayerName =
    state.players.find((p) => p.id === state.currentTurnPlayerId)?.name || 'opponent';

  return (
    <div className="relative h-full w-full flex flex-col justify-between overflow-hidden select-none">
      {/* Compact Top HUD */}
      <header className="relative z-20 flex items-center justify-between px-2.5 sm:px-5 py-2 bg-slate-950/75 md:bg-slate-950/40 md:backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm tracking-wider shadow">
            {state.roomCode}
          </span>
          <button
            onClick={copyInvite}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Invite'}</span>
          </button>
          <span className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold uppercase text-white/80">
            {state.settings.mode.replace('_', ' ')}
          </span>
          {state.matchExpiresAt && <MatchCountdownBadge matchExpiresAt={state.matchExpiresAt} />}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => setReactionsOpen((v) => !v)}
            title="Quick Reactions"
            className="md:hidden p-2 rounded-xl bg-white/10 active:scale-95 text-white cursor-pointer"
          >
            <Smile className="w-4 h-4 text-amber-300" />
          </button>
          <button
            onClick={cycleTheme}
            title="Switch Table Theme"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white cursor-pointer"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setChatOpen((v) => !v)}
            className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            onClick={onLeave}
            title="Leave Match"
            className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 active:scale-95 text-red-200 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Opponents Row */}
      <div className="relative z-10 flex flex-wrap items-start justify-center gap-1.5 sm:gap-4 px-2 pt-1.5 sm:pt-3">
        {opponents.map((p) => {
          const playerReaction = reactions.find((r) => r.playerId === p.id);
          return (
            <OpponentSeat
              key={p.id}
              player={p}
              isTurn={state.currentTurnPlayerId === p.id}
              isCatchable={state.unoVulnerablePlayerId === p.id}
              isSkipped={skippedPlayerId === p.id}
              isUnoBurst={unoBurstPlayerId === p.id}
              isBouncing={lastActionPlayerId === p.id}
              turnExpiresAt={state.turnExpiresAt}
              turnTimerSeconds={state.settings.turnTimerSeconds}
              is2v2={state.settings.mode === '2v2'}
              reaction={playerReaction}
              onCatchUno={onCatchUno}
            />
          );
        })}
      </div>

      {/* Center Oval Tabletop (z-10) */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-3 py-2">
        <div
          className="relative w-[288px] h-[168px] sm:w-[480px] sm:h-[250px] rounded-[110px] sm:rounded-[135px] border-[5px] sm:border-[8px] border-[#b68d40]/55 ring-1 sm:ring-2 ring-amber-200/20 table-rim bg-black/20 flex items-center justify-center gap-7 sm:gap-14 transition-colors duration-300"
        >
          {/* Warm overhead center spotlight */}
          <div className="hidden md:block absolute inset-0 rounded-[128px] bg-[radial-gradient(circle_at_50%_45%,rgba(255,248,220,0.16)_0%,transparent_65%)] pointer-events-none" />

          {/* Rotating direction ring indicator */}
          <motion.div
            animate={{ rotate: state.direction === 1 ? 360 : -360 }}
            transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
            className={`absolute inset-2 sm:inset-2.5 rounded-[104px] sm:rounded-[120px] border-2 border-dashed ${colorStyle.ring} opacity-60 pointer-events-none`}
          />

          {/* Direction badge */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/90 border border-amber-300/40 flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-white/95 shadow">
            {state.direction === 1 ? (
              <>
                <RotateCw className="w-3 h-3 text-amber-300" />
                Clockwise
              </>
            ) : (
              <>
                <RotateCcw className="w-3 h-3 text-sky-300" />
                Counter-CW
              </>
            )}
          </div>

          {/* Active color badge */}
          <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/90 border border-white/25 flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-white shadow">
            <span className={`w-2.5 h-2.5 rounded-full ${colorStyle.bg} border border-white`} />
            {colorStyle.label}
            {state.pendingDrawStack > 0 && (
              <span className="ml-1 px-1.5 rounded bg-rose-600 text-white font-display">
                +{state.pendingDrawStack}
              </span>
            )}
          </div>

          {/* 3D Stacked Draw Pile */}
          <div className="relative flex flex-col items-center">
            <div className="hidden sm:block absolute -inset-2.5 rounded-2xl bg-black/35 border border-amber-300/20 shadow-inner pointer-events-none" />
            <motion.div
              key={`deck_${shuffleKey}`}
              animate={shuffleKey > 0 ? { rotate: [0, -6, 6, -4, 4, 0], scale: [1, 1.05, 1] } : undefined}
              transition={{ duration: 0.45 }}
              className="relative"
            >
              <div className="absolute top-1.5 left-1.5 opacity-60 pointer-events-none">
                <UnoCard faceDown size="md" />
              </div>
              <motion.div
                whileTap={isMyTurn ? { scale: 0.94 } : undefined}
                className="relative"
              >
                <UnoCard
                  faceDown
                  size="md"
                  onClick={isMyTurn ? onDrawCard : undefined}
                  className={
                    isMyTurn && (!canPlayAny || state.pendingDrawStack > 0)
                      ? 'ring-3 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.75)]'
                      : ''
                  }
                />
                <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 border border-white/35 text-[10px] sm:text-[11px] font-display font-bold text-white shadow">
                  {state.drawPileCount}
                </span>
              </motion.div>
            </motion.div>
          </div>

          {/* Visible Thrown / Discard Pile (last 5-8 cards + staggered fan for stacked +2/+4) */}
          <div className="relative w-20 sm:w-24 aspect-[2.5/3.5] flex items-center justify-center">
            <div
              className={`absolute -inset-2.5 sm:-inset-3 rounded-3xl ${colorStyle.glow} opacity-65 pointer-events-none transition-all duration-300`}
            />

            {state.discardPile.map((card, idx) => {
              const isTop = idx === state.discardPile.length - 1;
              const stackIndexFromEnd = state.discardPile.length - 1 - idx;
              const isPartOfStack =
                stackedDrawCount > 1 && stackIndexFromEnd < stackedDrawCount;
              const stackFanPos = isPartOfStack
                ? stackedDrawCount - 1 - stackIndexFromEnd - (stackedDrawCount - 1) / 2
                : 0;

              return (
                <motion.div
                  key={card.id}
                  initial={
                    isTop
                      ? { scale: 1.24, y: 40, opacity: 0.4, rotate: (card.rotation || 0) - 10 }
                      : false
                  }
                  animate={{
                    scale: isTop ? 1.04 : 0.96,
                    x: isPartOfStack ? stackFanPos * 12 : isTop ? 0 : card.offsetX || 0,
                    y: isPartOfStack ? stackFanPos * -5 - 4 : isTop ? -3 : card.offsetY || 0,
                    opacity: isTop || isPartOfStack ? 1 : 0.88,
                    rotate: isPartOfStack ? stackFanPos * 8 : card.rotation || 0,
                  }}
                  transition={{ type: 'spring', stiffness: 350, damping: 22 }}
                  style={{ zIndex: idx + 1 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <UnoCard card={card} size="md" sevenZeroActive={state.settings.sevenZero} />
                </motion.div>
              );
            })}

            {state.pendingDrawStack > 0 && (
              <motion.div
                key={`stack_badge_${state.pendingDrawStack}`}
                initial={{ scale: 0.6 }}
                animate={{ scale: [1.15, 1, 1.08, 1] }}
                transition={{ duration: 0.45 }}
                className="absolute -top-6 z-30 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 border-2 border-white text-white font-display font-bold text-[11px] sm:text-sm shadow-[0_0_16px_rgba(239,68,68,0.85)] whitespace-nowrap pointer-events-none"
              >
                STACK: +{state.pendingDrawStack}
              </motion.div>
            )}
          </div>
        </div>

        {/* 2v2 Teammate Hand Peek */}
        {state.settings.mode === '2v2' && state.teammateHand && (
          <div className="hidden lg:flex flex-col items-start gap-1 absolute left-4 top-1/2 -translate-y-1/2 bg-slate-950/60 backdrop-blur-md p-2.5 rounded-2xl border border-sky-400/30 max-w-[190px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Partner&apos;s Hand ({state.teammateHand.length})
            </span>
            <div className="flex flex-wrap gap-1">
              {state.teammateHand.slice(0, 10).map((c) => (
                <UnoCard key={c.id} card={c} size="xs" />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Prompts (Thumb-friendly Draw & Play, Wild +4 Challenge) */}
      <AnimatePresence>
        {state.pendingDrawnPlay && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="relative z-30 mx-auto mb-1.5 px-3.5 py-2 rounded-2xl bg-slate-900/95 border border-amber-400/60 shadow-2xl flex items-center gap-2.5"
          >
            <UnoCard card={state.pendingDrawnPlay} size="sm" />
            <div className="text-xs sm:text-sm font-bold text-white hidden sm:block">
              Playable card drawn!
            </div>
            <button
              onClick={() => {
                const c = state.pendingDrawnPlay!;
                if (c.value === 'wild' || c.value === 'wild4') {
                  setPendingWildCard({ cardId: c.id, isDrawnCard: true });
                } else {
                  onPlayDrawnCard(true);
                }
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 active:scale-95 text-white font-display font-bold text-sm cursor-pointer transition"
            >
              Play Now
            </button>
            <button
              onClick={() => onPlayDrawnCard(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white/15 active:scale-95 text-white font-bold text-sm cursor-pointer transition"
            >
              Pass
            </button>
          </motion.div>
        )}

        {state.pendingChallenge && state.pendingChallenge.challengerId === state.myId && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="relative z-30 mx-auto mb-1.5 px-4 py-2.5 rounded-2xl bg-slate-900/95 border-2 border-rose-400 shadow-2xl flex flex-wrap items-center justify-center gap-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Wild +4 played on you!
            </div>
            <button
              onClick={() => onRespondChallenge(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/15 active:scale-95 text-white font-bold text-xs sm:text-sm cursor-pointer"
            >
              Accept (+4)
            </button>
            <button
              onClick={() => onRespondChallenge(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 active:scale-95 text-white font-display font-bold text-xs sm:text-sm cursor-pointer shadow-lg"
            >
              Challenge Bluff!
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Collapsible Quick Reactions Popover */}
      <AnimatePresence>
        {reactionsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="md:hidden fixed top-14 right-3 z-40 p-2 rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl flex flex-wrap gap-1.5 max-w-[240px]"
          >
            {QUICK_REACTIONS.map((rx) => (
              <button
                key={rx}
                onClick={() => {
                  onSendReaction(rx);
                  setReactionsOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 active:scale-95 text-xs font-semibold text-white cursor-pointer"
              >
                {rx}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Controls + Responsive Swipeable/Fanned Hand (z-20 pointer-events-auto) */}
      <div className="relative z-20 pointer-events-auto pt-1 pb-safe px-2 flex flex-col items-center gap-1.5">
        {/* Thumb-friendly Action Row: Desktop Reactions + Draw / Discard All / UNO! */}
        <div className="w-full max-w-4xl flex items-center justify-between gap-2 px-1">
          <div className="hidden md:flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
            {QUICK_REACTIONS.map((rx) => (
              <button
                key={rx}
                onClick={() => onSendReaction(rx)}
                className="px-2.5 py-1 rounded-full bg-slate-950/55 hover:bg-white/20 active:scale-95 border border-white/10 text-xs font-semibold text-white whitespace-nowrap transition cursor-pointer"
              >
                {rx}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 w-full md:w-auto shrink-0">
            {isMyTurn && !state.pendingDrawnPlay && !state.pendingChallenge && (
              <button
                onClick={onDrawCard}
                className="md:hidden min-h-[40px] px-4 py-1.5 rounded-full bg-sky-500 active:scale-95 text-white font-display font-bold text-xs border border-white/60 shadow-lg cursor-pointer"
              >
                {state.pendingDrawStack > 0 ? `Draw +${state.pendingDrawStack}` : 'Draw Card'}
              </button>
            )}

            {state.settings.discardAll && isMyTurn && (
              <button
                onClick={() => setDiscardAllArmed((v) => !v)}
                className={`min-h-[38px] px-3 py-1.5 rounded-full font-display font-bold text-xs flex items-center gap-1 border active:scale-95 transition cursor-pointer ${
                  discardAllArmed
                    ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-950/70 text-white/85 border-white/20'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Discard All
              </button>
            )}

            {showUnoButton && (
              <motion.button
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 0.85 }}
                onClick={onCallUno}
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-red-500 via-rose-600 to-amber-500 active:scale-95 text-white font-display font-bold text-base border-2 border-white shadow-[0_0_20px_rgba(239,68,68,0.8)] cursor-pointer"
              >
                UNO!
              </motion.button>
            )}
          </div>
        </div>

        {/* Bottom Player Hand: Swipeable Tight Rail on Mobile, Fanned Arc on Desktop */}
        <div className="relative w-full flex items-end justify-start sm:justify-center overflow-x-auto no-scrollbar pt-7 pb-2 px-4 sm:px-6 min-h-[134px] sm:min-h-[172px]">
          <div className="flex items-end mx-auto">
            <AnimatePresence mode="popLayout">
              {state.hand.map((card, idx) => {
                const playable = isPlayableClient(card, state);
                const mid = (state.hand.length - 1) / 2;
                const offset = idx - mid;
                const angle = Math.max(-16, Math.min(16, offset * 2));
                const lift = Math.abs(offset) * 1.4;
                const overlap =
                  state.hand.length > 10 ? '-ml-7 sm:-ml-10' : '-ml-5 sm:-ml-7';

                return (
                  <motion.div
                    key={card.id}
                    layout
                    initial={{ y: -120, scale: 0.6, rotateY: 180, opacity: 0 }}
                    animate={{
                      y: lift,
                      scale: 1,
                      rotateY: 0,
                      opacity: 1,
                      rotate: angle,
                    }}
                    exit={{ y: -110, scale: 0.7, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 330, damping: 25 }}
                    className={`${idx === 0 ? '' : overlap} shrink-0`}
                    style={{ zIndex: idx + 1 }}
                  >
                    <UnoCard
                      card={card}
                      size="md"
                      playable={playable}
                      dimmed={isMyTurn && !playable}
                      sevenZeroActive={state.settings.sevenZero}
                      tiltEnabled={playable}
                      onClick={() => handleCardClick(card)}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        {/* Local player turn indicator */}
        <LocalTurnPill
          turnExpiresAt={state.turnExpiresAt}
          turnTimerSeconds={state.settings.turnTimerSeconds}
          pendingDrawStack={state.pendingDrawStack}
          isMyTurn={isMyTurn}
          activePlayerName={activePlayerName}
        />
      </div>

      {/* 7-0 Swap Rule Player Picker Modal */}
      <AnimatePresence>
        {state.pendingSwapChoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/75 md:backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.88, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.88, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-3xl bg-slate-900 border border-sky-400/50 shadow-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-center gap-2 text-sky-300 font-display text-xl sm:text-2xl font-bold text-center">
                <ArrowLeftRight className="w-5 h-5 shrink-0" />
                Swap Hands With...
              </div>
              <p className="text-xs text-white/65 text-center">
                You played a <span className="font-bold text-white">7</span>! Tap an opponent to
                swap hands.
              </p>

              <div className="space-y-2 overflow-y-auto pr-1">
                {opponents.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onChooseSwapTarget(p.id)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/10 active:scale-95 hover:bg-sky-500/25 border border-white/15 hover:border-sky-400 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 border-white/60 shadow"
                        style={{ background: `linear-gradient(135deg, ${p.avatarColor}, #0f172a)` }}
                      >
                        {p.avatar}
                      </div>
                      <span className="font-bold text-white text-sm">{p.name}</span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-display font-bold text-xs">
                      {p.cardCount} {p.cardCount === 1 ? 'card' : 'cards'}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible Live Chat Drawer */}
      <AnimatePresence>
        {chatOpen && (
          <motion.aside
            initial={{ x: 320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 320, opacity: 0 }}
            className="fixed top-14 right-2 sm:right-3 bottom-24 w-[calc(100vw-1rem)] max-w-xs z-50 pointer-events-auto rounded-2xl bg-slate-900/95 md:backdrop-blur-xl border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-bold text-sm text-white">Table Chat</span>
              <button
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 active:scale-95 text-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-3 space-y-2 overflow-y-auto">
              {chatMessages.length === 0 && (
                <div className="text-xs text-white/40 text-center mt-8">Say hello to the table!</div>
              )}
              {chatMessages.map((m) => (
                <div key={m.id} className="text-xs bg-white/5 rounded-xl px-3 py-2">
                  <span className="font-bold text-amber-300">{m.playerName}: </span>
                  <span className="text-white/90 break-words">{m.message}</span>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                onSendChat(chatInput);
                setChatInput('');
              }}
              className="p-2 border-t border-white/10 flex gap-1.5"
            >
              <input
                type="text"
                maxLength={200}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type message..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/10 text-xs text-white placeholder-white/40 focus:outline-none"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-sky-500 active:scale-95 text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Wild Color Picker */}
      <ColorPicker
        open={Boolean(pendingWildCard)}
        onSelect={handleColorSelected}
        onCancel={() => setPendingWildCard(null)}
      />
    </div>
  );
};
