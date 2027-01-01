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
    glow: 'shadow-[0_0_28px_rgba(230,32,32,0.75)] ring-2 ring-rose-400/80',
    bg: 'bg-[#E62020]',
    label: 'Red',
  },
  blue: {
    ring: 'border-sky-400/80 shadow-sky-500/40',
    glow: 'shadow-[0_0_28px_rgba(0,102,204,0.75)] ring-2 ring-sky-400/80',
    bg: 'bg-[#0066CC]',
    label: 'Blue',
  },
  green: {
    ring: 'border-emerald-400/80 shadow-emerald-500/40',
    glow: 'shadow-[0_0_28px_rgba(30,158,62,0.75)] ring-2 ring-emerald-400/80',
    bg: 'bg-[#1E9E3E]',
    label: 'Green',
  },
  yellow: {
    ring: 'border-amber-300/90 shadow-amber-400/40',
    glow: 'shadow-[0_0_28px_rgba(255,210,0,0.75)] ring-2 ring-amber-300/80',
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
  if (remainingSec <= 3) return '#ef4444'; // pulsing Red
  if (remainingSec <= 5) return '#facc15'; // Yellow
  return '#22c55e'; // Green
}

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
  const [now, setNow] = useState(Date.now());
  const [pendingWildCard, setPendingWildCard] = useState<{
    cardId: string;
    isDrawnCard?: boolean;
  } | null>(null);
  const [discardAllArmed, setDiscardAllArmed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatMessages.length);
  }, [chatOpen, chatMessages.length]);

  const unreadCount = chatOpen ? 0 : Math.max(0, chatMessages.length - lastSeenChatCount);

  const me = state.players.find((p) => p.id === state.myId);
  const isMyTurn = state.currentTurnPlayerId === state.myId;
  const canPlayAny = state.hand.some((c) => isPlayableClient(c, state));

  // Order opponents clockwise starting after me
  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === state.myId);
    if (myIdx === -1) return state.players;
    const list: PlayerPublic[] = [];
    for (let i = 1; i < state.players.length; i++) {
      list.push(state.players[(myIdx + i) % state.players.length]);
    }
    return list;
  }, [state.players, state.myId]);

  // Turn timer remaining seconds & progress
  const turnRemainingSec = useMemo(() => {
    if (!state.turnExpiresAt || state.settings.turnTimerSeconds === 0) return 0;
    return Math.max(0, (state.turnExpiresAt - now) / 1000);
  }, [state.turnExpiresAt, state.settings.turnTimerSeconds, now]);

  const turnProgress = useMemo(() => {
    if (state.settings.turnTimerSeconds === 0) return 0;
    return Math.min(1, turnRemainingSec / state.settings.turnTimerSeconds);
  }, [turnRemainingSec, state.settings.turnTimerSeconds]);

  // Crisp ticking sound on last 3 seconds of active player's turn
  useEffect(() => {
    if (state.phase !== 'playing' || state.settings.turnTimerSeconds === 0) {
      lastTickSecRef.current = null;
      return;
    }
    const ceilSec = Math.ceil(turnRemainingSec);
    if (ceilSec >= 1 && ceilSec <= 3 && lastTickSecRef.current !== ceilSec) {
      lastTickSecRef.current = ceilSec;
      soundEngine.playTimerTick(true);
    } else if (ceilSec > 3) {
      lastTickSecRef.current = null;
    }
  }, [turnRemainingSec, state.phase, state.settings.turnTimerSeconds]);

  // Fast 3-min match countdown
  const matchCountdown = useMemo(() => {
    if (!state.matchExpiresAt) return null;
    const sec = Math.max(0, Math.ceil((state.matchExpiresAt - now) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }, [state.matchExpiresAt, now]);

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

  const myRemainingCeil = Math.ceil(turnRemainingSec);
  const myTimerColor = getTimerColor(turnRemainingSec);

  // Count consecutive stacked +2 or +4 cards at the top of discardPile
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

  return (
    <div className="relative h-full w-full flex flex-col justify-between overflow-hidden select-none">
      {/* Top HUD */}
      <header className="relative z-20 flex items-center justify-between px-3 sm:px-5 py-2.5 bg-slate-950/40 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm tracking-wider shadow">
            {state.roomCode}
          </span>
          <button
            onClick={copyInvite}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Invite'}</span>
          </button>
          <span className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold uppercase text-white/80">
            {state.settings.mode.replace('_', ' ')}
          </span>
          {matchCountdown && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/85 text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1 animate-pulse">
              <Clock className="w-3.5 h-3.5" />
              {matchCountdown}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={cycleTheme}
            title="Switch Table Theme"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setChatOpen((v) => !v)}
            className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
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
            className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-200 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Opponents Row / Arc */}
      <div className="relative z-10 flex flex-wrap items-start justify-center gap-2 sm:gap-5 px-2 pt-2 sm:pt-3">
        {opponents.map((p) => {
          const isTurn = state.currentTurnPlayerId === p.id;
          const isCatchable = state.unoVulnerablePlayerId === p.id;
          const recentReaction = reactions.find(
            (r) => r.playerId === p.id && now - r.timestamp < 3200
          );
          const strokeColor = isTurn ? getTimerColor(turnRemainingSec) : '#fbbf24';
          const isUrgent = isTurn && turnRemainingSec <= 3 && state.settings.turnTimerSeconds > 0;
          const isBouncing = lastActionPlayerId === p.id || Boolean(recentReaction);
          const isSkipped = skippedPlayerId === p.id;
          const isUnoBurst = unoBurstPlayerId === p.id;

          return (
            <div key={p.id} className="relative flex flex-col items-center">
              {/* Floating reaction bubble */}
              <AnimatePresence>
                {recentReaction && (
                  <motion.div
                    key={recentReaction.id}
                    initial={{ opacity: 0, y: 8, scale: 0.6 }}
                    animate={{ opacity: 1, y: -6, scale: 1 }}
                    exit={{ opacity: 0, y: -18, scale: 0.8 }}
                    className="absolute -top-9 z-30 px-2.5 py-1 rounded-2xl bg-white text-slate-900 font-bold text-xs sm:text-sm shadow-xl whitespace-nowrap border border-slate-200"
                  >
                    {recentReaction.content}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Skip ban stamp over skipped avatar */}
              <AnimatePresence>
                {isSkipped && (
                  <motion.div
                    initial={{ scale: 2, opacity: 0, rotate: -20 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    className="absolute -top-3 z-30 w-10 h-10 rounded-full bg-rose-600 border-2 border-white shadow-xl flex items-center justify-center text-white font-display font-bold text-lg pointer-events-none"
                  >
                    ⊘
                  </motion.div>
                )}
              </AnimatePresence>

              {/* UNO! / Catch radial burst */}
              <AnimatePresence>
                {isUnoBurst && (
                  <motion.div
                    initial={{ scale: 0.5, opacity: 1 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8 }}
                    className="absolute inset-0 rounded-2xl border-4 border-amber-300 pointer-events-none z-20"
                  />
                )}
              </AnimatePresence>

              <motion.div
                animate={
                  isBouncing
                    ? { y: [0, -8, 0], scale: [1, 1.09, 1] }
                    : isTurn
                    ? { scale: 1.06 }
                    : { scale: 1 }
                }
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                className={`relative flex items-center gap-2 px-2.5 py-1.5 rounded-2xl backdrop-blur-md border transition ${
                  isTurn
                    ? 'bg-slate-900/80 border-amber-300/85'
                    : 'bg-slate-950/50 border-white/15'
                }`}
              >
                {/* Gliding Turn Transition Spotlight */}
                {isTurn && (
                  <motion.div
                    layoutId="active-turn-spotlight"
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="absolute -inset-1 rounded-[18px] border-2 border-amber-300/80 shadow-[0_0_26px_rgba(251,191,36,0.55)] pointer-events-none"
                  />
                )}

                {/* Avatar with 10s circular countdown progress ring */}
                <div
                  className={`relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center ${
                    isUrgent ? 'animate-pulse' : ''
                  }`}
                >
                  {isTurn && state.settings.turnTimerSeconds > 0 && (
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="3.2"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3.2"
                        strokeDasharray={100.5}
                        strokeDashoffset={100.5 * (1 - turnProgress)}
                        strokeLinecap="round"
                        style={{ transition: 'stroke 0.25s ease' }}
                      />
                    </svg>
                  )}
                  <div
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-base sm:text-lg border-2 border-white/80 shadow"
                    style={{
                      background: `linear-gradient(135deg, ${p.avatarColor}, #0f172a)`,
                    }}
                  >
                    {p.avatar}
                  </div>
                </div>

                <div className="text-left">
                  <div className="text-xs sm:text-sm font-bold text-white leading-tight max-w-[82px] truncate flex items-center gap-1">
                    {p.name}
                    {!p.connected && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] font-display font-bold px-1.5 rounded bg-white/15 text-amber-200">
                      {p.cardCount} {p.cardCount === 1 ? 'card' : 'cards'}
                    </span>
                    {isTurn && state.settings.turnTimerSeconds > 0 && (
                      <span
                        className="text-[10px] font-display font-bold px-1.5 rounded bg-black/40"
                        style={{ color: strokeColor }}
                      >
                        {Math.ceil(turnRemainingSec)}s
                      </span>
                    )}
                    {p.hasCalledUno && (
                      <span className="text-[10px] font-display font-bold px-1.5 rounded bg-red-600 text-white animate-pulse">
                        UNO!
                      </span>
                    )}
                    {state.settings.mode === '2v2' && (
                      <span
                        className={`text-[9px] font-bold px-1 rounded ${
                          p.teamIndex === 0 ? 'bg-sky-500/40 text-sky-200' : 'bg-rose-500/40 text-rose-200'
                        }`}
                      >
                        T{p.teamIndex + 1}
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
                  onClick={() => onCatchUno(p.id)}
                  className="mt-1 px-2.5 py-0.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-xs shadow-lg border border-white cursor-pointer"
                >
                  CATCH! (+2)
                </motion.button>
              )}
            </div>
          );
        })}
      </div>

      {/* Center Oval Tabletop: Wooden/Brushed-Gold Rim + Warm Spotlight + Draw & Discard Piles */}
      <div className="relative flex-1 flex items-center justify-center px-4">
        <div
          className={`relative w-[310px] h-[190px] sm:w-[480px] sm:h-[250px] rounded-[135px] border-[8px] border-[#b68d40]/55 ring-2 ring-amber-200/20 table-rim bg-black/20 backdrop-blur-[2px] flex items-center justify-center gap-8 sm:gap-14 transition-colors duration-300`}
        >
          {/* Warm overhead center spotlight */}
          <div className="absolute inset-0 rounded-[128px] bg-[radial-gradient(circle_at_50%_45%,rgba(255,248,220,0.16)_0%,transparent_65%)] pointer-events-none" />

          {/* Rotating direction ring indicator */}
          <motion.div
            animate={{ rotate: state.direction === 1 ? 360 : -360 }}
            transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
            className={`absolute inset-2.5 rounded-[120px] border-2 border-dashed ${colorStyle.ring} opacity-60 pointer-events-none`}
          />

          {/* Direction badge */}
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-3.5 py-0.5 rounded-full bg-slate-950/90 border border-amber-300/40 flex items-center gap-1.5 text-[11px] font-bold text-white/95 shadow-lg">
            {state.direction === 1 ? (
              <>
                <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                Clockwise
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-sky-300" />
                Counter-CW
              </>
            )}
          </div>

          {/* Active color badge */}
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-0.5 rounded-full bg-slate-950/90 border border-white/25 flex items-center gap-1.5 text-[11px] font-bold text-white shadow-lg">
            <span className={`w-3 h-3 rounded-full ${colorStyle.bg} border border-white shadow`} />
            Active: {colorStyle.label}
            {state.pendingDrawStack > 0 && (
              <span className="ml-1 px-1.5 rounded bg-rose-600 text-white font-display">
                +{state.pendingDrawStack}
              </span>
            )}
          </div>

          {/* 3D Stacked Draw Pile on Custom Deck-Holder Mat */}
          <div className="relative flex flex-col items-center">
            <div className="absolute -inset-2.5 rounded-2xl bg-black/35 border border-amber-300/20 shadow-inner pointer-events-none" />
            <motion.div
              key={`deck_${shuffleKey}`}
              animate={shuffleKey > 0 ? { rotate: [0, -6, 6, -4, 4, 0], scale: [1, 1.05, 1] } : undefined}
              transition={{ duration: 0.45 }}
              className="relative"
            >
              <div className="absolute top-2 left-2 opacity-60 pointer-events-none">
                <UnoCard faceDown size="md" />
              </div>
              <div className="absolute top-1 left-1 opacity-80 pointer-events-none">
                <UnoCard faceDown size="md" />
              </div>
              <motion.div
                whileHover={isMyTurn ? { scale: 1.05, y: -4 } : undefined}
                whileTap={isMyTurn ? { scale: 0.95 } : undefined}
                className="relative"
              >
                <UnoCard
                  faceDown
                  size="md"
                  onClick={isMyTurn ? onDrawCard : undefined}
                  className={
                    isMyTurn && (!canPlayAny || state.pendingDrawStack > 0)
                      ? 'ring-3 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.75)]'
                      : ''
                  }
                />
                <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 border border-white/35 text-[11px] font-display font-bold text-white shadow">
                  {state.drawPileCount}
                </span>
              </motion.div>
            </motion.div>
          </div>

          {/* Visible Thrown / Discard Pile (last 5-8 cards + staggered fan for stacked +2/+4) */}
          <div className="relative w-20 sm:w-24 aspect-[2.5/3.5] flex items-center justify-center">
            {/* Active color halo around discard pile */}
            <div
              className={`absolute -inset-3 rounded-3xl ${colorStyle.glow} opacity-65 pointer-events-none transition-all duration-300`}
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
                      ? { scale: 1.28, y: 48, opacity: 0.4, rotate: (card.rotation || 0) - 10 }
                      : false
                  }
                  animate={{
                    scale: isTop ? 1.04 : 0.96,
                    x: isPartOfStack ? stackFanPos * 14 : isTop ? 0 : card.offsetX || 0,
                    y: isPartOfStack ? stackFanPos * -6 - 4 : isTop ? -3 : card.offsetY || 0,
                    opacity: isTop || isPartOfStack ? 1 : 0.88,
                    rotate: isPartOfStack ? stackFanPos * 9 : card.rotation || 0,
                  }}
                  transition={{ type: 'spring', stiffness: 350, damping: 22 }}
                  style={{ zIndex: idx + 1 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <UnoCard card={card} size="md" sevenZeroActive={state.settings.sevenZero} />
                </motion.div>
              );
            })}

            {/* Bold pulsing cumulative STACK: +N badge */}
            {state.pendingDrawStack > 0 && (
              <motion.div
                key={`stack_badge_${state.pendingDrawStack}`}
                initial={{ scale: 0.6 }}
                animate={{ scale: [1.15, 1, 1.08, 1] }}
                transition={{ duration: 0.45 }}
                className="absolute -top-6 z-30 px-3 py-1 rounded-full bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 border-2 border-white text-white font-display font-bold text-xs sm:text-sm shadow-[0_0_20px_rgba(239,68,68,0.9)] whitespace-nowrap pointer-events-none"
              >
                STACK: +{state.pendingDrawStack}
              </motion.div>
            )}
          </div>
        </div>

        {/* 2v2 Teammate Hand Peek */}
        {state.settings.mode === '2v2' && state.teammateHand && (
          <div className="hidden lg:flex flex-col items-start gap-1 absolute left-4 top-1/2 -translate-y-1/2 bg-slate-950/55 backdrop-blur-md p-2.5 rounded-2xl border border-sky-400/30 max-w-[190px]">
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

      {/* Action Prompts (Draw & Play, Wild +4 Challenge) */}
      <AnimatePresence>
        {state.pendingDrawnPlay && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="relative z-30 mx-auto mb-2 px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-amber-400/60 shadow-2xl flex items-center gap-3"
          >
            <UnoCard card={state.pendingDrawnPlay} size="sm" />
            <div className="text-xs sm:text-sm font-bold text-white">Playable card drawn!</div>
            <button
              onClick={() => {
                const c = state.pendingDrawnPlay!;
                if (c.value === 'wild' || c.value === 'wild4') {
                  setPendingWildCard({ cardId: c.id, isDrawnCard: true });
                } else {
                  onPlayDrawnCard(true);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-xs sm:text-sm cursor-pointer"
            >
              Play Now
            </button>
            <button
              onClick={() => onPlayDrawnCard(false)}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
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
            className="relative z-30 mx-auto mb-2 px-5 py-3 rounded-2xl bg-slate-900/95 border-2 border-rose-400 shadow-2xl flex flex-wrap items-center justify-center gap-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              Wild +4 played on you!
            </div>
            <button
              onClick={() => onRespondChallenge(false)}
              className="px-4 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
            >
              Accept (+4)
            </button>
            <button
              onClick={() => onRespondChallenge(true)}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:brightness-110 text-white font-display font-bold text-xs sm:text-sm cursor-pointer shadow-lg"
            >
              Challenge Bluff!
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Controls + Your Fanned Hand */}
      <div className="relative z-20 pb-3 pt-1 px-2 flex flex-col items-center gap-2">
        {/* Quick Reactions + UNO! + Discard All */}
        <div className="w-full max-w-4xl flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
            {QUICK_REACTIONS.map((rx) => (
              <button
                key={rx}
                onClick={() => onSendReaction(rx)}
                className="px-2.5 py-1 rounded-full bg-slate-950/55 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white whitespace-nowrap transition cursor-pointer"
              >
                {rx}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {state.settings.discardAll && isMyTurn && (
              <button
                onClick={() => setDiscardAllArmed((v) => !v)}
                className={`px-3 py-1.5 rounded-full font-display font-bold text-xs flex items-center gap-1 border transition cursor-pointer ${
                  discardAllArmed
                    ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-950/60 text-white/80 border-white/20 hover:bg-white/15'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Discard All
              </button>
            )}

            {showUnoButton && (
              <motion.button
                animate={{ scale: [1, 1.12, 1] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
                onClick={onCallUno}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-red-500 via-rose-600 to-amber-500 text-white font-display font-bold text-base border-2 border-white shadow-[0_0_25px_rgba(239,68,68,0.8)] cursor-pointer"
              >
                UNO!
              </motion.button>
            )}
          </div>
        </div>

        {/* Fanned Hand with Curved Draw-Fly + 3D Flip + Layout Slide */}
        <div className="relative w-full flex items-end justify-center overflow-x-auto no-scrollbar pt-8 pb-3 px-6 min-h-[145px] sm:min-h-[178px] perspective-1000">
          <div className="flex items-end justify-center">
            <AnimatePresence mode="popLayout">
              {state.hand.map((card, idx) => {
                const playable = isPlayableClient(card, state);
                const mid = (state.hand.length - 1) / 2;
                const offset = idx - mid;
                const angle = Math.max(-18, Math.min(18, offset * 2.2));
                const lift = Math.abs(offset) * 1.6;
                const overlap = state.hand.length > 10 ? '-ml-9 sm:-ml-10' : '-ml-6 sm:-ml-7';

                return (
                  <motion.div
                    key={card.id}
                    layout
                    initial={{ y: -160, scale: 0.55, rotateY: 180, opacity: 0 }}
                    animate={{
                      y: lift,
                      scale: 1,
                      rotateY: 0,
                      opacity: 1,
                      rotate: angle,
                    }}
                    exit={{ y: -140, scale: 0.7, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className={idx === 0 ? '' : overlap}
                    style={{ zIndex: idx + 1, transformStyle: 'preserve-3d' }}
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

        {/* Local player turn indicator + 10s progress ring */}
        <div className="text-xs font-bold text-white/85 flex items-center gap-2">
          {isMyTurn ? (
            <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-950/75 border border-amber-300/60 shadow-lg">
              {state.settings.turnTimerSeconds > 0 && (
                <div className="relative w-5 h-5 flex items-center justify-center">
                  <svg className="w-5 h-5 -rotate-90" viewBox="0 0 24 24">
                    <circle
                      cx="12"
                      cy="12"
                      r="10"
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="10"
                      fill="none"
                      stroke={myTimerColor}
                      strokeWidth="3"
                      strokeDasharray={62.8}
                      strokeDashoffset={62.8 * (1 - turnProgress)}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              )}
              <span className="font-display font-bold text-amber-300">
                YOUR TURN{' '}
                {state.pendingDrawStack > 0
                  ? `(Stack or Draw +${state.pendingDrawStack})`
                  : state.settings.turnTimerSeconds > 0
                  ? `• ${myRemainingCeil}s`
                  : ''}
              </span>
            </div>
          ) : (
            <span className="px-3 py-1 rounded-full bg-slate-950/55 text-white/75">
              Waiting for{' '}
              {state.players.find((p) => p.id === state.currentTurnPlayerId)?.name || 'opponent'}...
            </span>
          )}
        </div>
      </div>

      {/* 7-0 Swap Rule Player Picker Modal */}
      <AnimatePresence>
        {state.pendingSwapChoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="w-full max-w-md rounded-3xl bg-slate-900 border border-sky-400/50 shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-6 space-y-4"
            >
              <div className="flex items-center justify-center gap-2 text-sky-300 font-display text-2xl font-bold">
                <ArrowLeftRight className="w-6 h-6" />
                Choose a Player to Swap Hands With
              </div>
              <p className="text-xs text-white/65 text-center">
                You played a <span className="font-bold text-white">7</span>! Pick any opponent to
                exchange your entire hand with theirs.
              </p>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {opponents.map((p) => (
                  <motion.button
                    key={p.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onChooseSwapTarget(p.id)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/10 hover:bg-sky-500/25 border border-white/15 hover:border-sky-400 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 border-white/60 shadow"
                        style={{ backgroundColor: p.avatarColor }}
                      >
                        {p.avatar}
                      </div>
                      <span className="font-bold text-white text-sm">{p.name}</span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-display font-bold text-xs">
                      {p.cardCount} {p.cardCount === 1 ? 'card' : 'cards'}
                    </span>
                  </motion.button>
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
            className="fixed top-14 right-3 bottom-24 w-72 sm:w-80 z-40 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-bold text-sm text-white">Table Chat</span>
              <button
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/70 cursor-pointer"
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
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white cursor-pointer"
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
