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
  ArrowDown,
} from 'lucide-react';
import {
  AnyCardColor,
  Card,
  CardColor,
  CardValue,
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

const COLOR_SORT_ORDER: Record<AnyCardColor, number> = {
  blue: 0,
  red: 1,
  green: 2,
  yellow: 3,
  wild: 4,
};

const VALUE_SORT_ORDER: Record<CardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

function sortHand(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const colorDiff = COLOR_SORT_ORDER[a.color] - COLOR_SORT_ORDER[b.color];
    if (colorDiff !== 0) return colorDiff;
    const valDiff = VALUE_SORT_ORDER[a.value] - VALUE_SORT_ORDER[b.value];
    if (valDiff !== 0) return valDiff;
    return a.id.localeCompare(b.id);
  });
}

const ACTIVE_COLOR_STYLES: Record<
  CardColor,
  { ring: string; glow: string; haloBg: string; bg: string; label: string }
> = {
  red: {
    ring: 'border-rose-400/80 shadow-rose-500/40',
    glow: 'shadow-[0_0_24px_rgba(229,34,34,0.65)] ring-2 ring-rose-400/80',
    haloBg: 'radial-gradient(circle at 50% 50%, rgba(229,34,34,0.18) 0%, transparent 70%)',
    bg: 'bg-[#E52222]',
    label: 'Red',
  },
  blue: {
    ring: 'border-sky-400/80 shadow-sky-500/40',
    glow: 'shadow-[0_0_24px_rgba(0,101,184,0.65)] ring-2 ring-sky-400/80',
    haloBg: 'radial-gradient(circle at 50% 50%, rgba(0,101,184,0.2) 0%, transparent 70%)',
    bg: 'bg-[#0065B8]',
    label: 'Blue',
  },
  green: {
    ring: 'border-emerald-400/80 shadow-emerald-500/40',
    glow: 'shadow-[0_0_24px_rgba(35,155,56,0.65)] ring-2 ring-emerald-400/80',
    haloBg: 'radial-gradient(circle at 50% 50%, rgba(35,155,56,0.18) 0%, transparent 70%)',
    bg: 'bg-[#239B38]',
    label: 'Green',
  },
  yellow: {
    ring: 'border-amber-300/90 shadow-amber-400/40',
    glow: 'shadow-[0_0_24px_rgba(252,209,22,0.65)] ring-2 ring-amber-300/80',
    haloBg: 'radial-gradient(circle at 50% 50%, rgba(252,209,22,0.16) 0%, transparent 70%)',
    bg: 'bg-[#FCD116]',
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
  winningThrowActive?: boolean;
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
    if (state.pendingDrawType === 'draw2' && (card.value === 'draw2' || card.value === 'wild4')) {
      return true;
    }
    if (state.pendingDrawType === 'wild4' && card.value === 'wild4') {
      return true;
    }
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

/* Isolated local YOUR TURN! pill with live countdown */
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
      <span className="px-3.5 py-1 rounded-full bg-slate-950/65 border border-white/10 text-white/75 text-xs font-bold">
        Waiting for {activePlayerName}...
      </span>
    );
  }

  return (
    <motion.div
      animate={{ scale: [1, 1.05, 1] }}
      transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
      className="flex items-center gap-2 px-4 py-1 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 text-slate-950 border-2 border-white shadow-[0_0_20px_rgba(251,191,36,0.8)] text-xs sm:text-sm font-display font-extrabold"
    >
      <span>YOUR TURN!</span>
      {pendingDrawStack > 0 ? (
        <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[11px]">
          Stack or +{pendingDrawStack}
        </span>
      ) : turnTimerSeconds > 0 ? (
        <span className="px-1.5 py-0.2 rounded bg-slate-950/85 text-amber-300 text-[11px]">
          {rem}s
        </span>
      ) : null}
    </motion.div>
  );
});

/* Isolated 3-second start countdown overlay with guaranteed auto-unmount */
const StartCountdownOverlay: React.FC<{ countdownEndsAt: number; onDone: () => void }> = React.memo(
  ({ countdownEndsAt, onDone }) => {
    const [sec, setSec] = useState(() =>
      Math.max(1, Math.ceil((countdownEndsAt - Date.now()) / 1000))
    );
    const lastTickRef = useRef<number | null>(null);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;

    useEffect(() => {
      const tick = () => {
        const rem = Math.max(0, Math.ceil((countdownEndsAt - Date.now()) / 1000));
        setSec(rem);
        if (rem >= 1 && rem <= 3 && lastTickRef.current !== rem) {
          lastTickRef.current = rem;
          soundEngine.playTimerTick(rem === 1);
        }
      };
      tick();
      const intervalId = setInterval(tick, 100);
      const msUntilEnd = Math.max(0, countdownEndsAt - Date.now());
      const hideTimer = setTimeout(() => {
        onDoneRef.current();
      }, msUntilEnd + 200);

      return () => {
        clearInterval(intervalId);
        clearTimeout(hideTimer);
      };
    }, [countdownEndsAt]);

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.08 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center px-4"
      >
        <motion.div
          key={sec}
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          className="px-8 py-5 rounded-3xl bg-slate-950/90 border-2 border-amber-300 shadow-[0_0_50px_rgba(251,191,36,0.65)] text-center"
        >
          <div className="text-xs sm:text-sm font-bold uppercase tracking-widest text-amber-300 mb-1">
            Game Starting In
          </div>
          <div className="font-display text-5xl sm:text-6xl font-extrabold text-white drop-shadow-[0_3px_0_#000]">
            {Math.max(1, sec)}
          </div>
        </motion.div>
      </motion.div>
    );
  }
);

/* Memoized Opponent Seat with Avatar, Name & Visual Fanned Face-Down Mini-Cards (No numeric count badge) */
const OpponentSeat: React.FC<{
  player: PlayerPublic;
  displayCardCount: number;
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
    displayCardCount,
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

    const overlapClass =
      displayCardCount > 10
        ? '-ml-2.5'
        : displayCardCount > 6
        ? '-ml-2'
        : '-ml-1.5';

    return (
      <div className="relative flex flex-col items-center shrink-0">
        <AnimatePresence>
          {visibleReaction && (
            <motion.div
              key={visibleReaction.id}
              initial={{ opacity: 0, y: 8, scale: 0.6 }}
              animate={{ opacity: 1, y: -6, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.8 }}
              className="absolute -top-8 z-30 px-2.5 py-0.5 rounded-2xl bg-white text-slate-900 font-bold text-xs shadow-lg whitespace-nowrap border border-slate-200 pointer-events-none"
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
              ? { scale: 1.06 }
              : { scale: 1 }
          }
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          className={`relative flex items-center gap-2 px-2.5 py-1.5 rounded-2xl md:backdrop-blur-md border transition ${
            isTurn
              ? 'bg-slate-900/90 border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.55)]'
              : 'bg-slate-950/70 border-white/15'
          }`}
        >
          {/* Neon active turn halo ring */}
          {isTurn && (
            <motion.div
              layoutId="active-turn-spotlight"
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="absolute -inset-1 rounded-[18px] border-2 border-cyan-300/90 shadow-[0_0_22px_rgba(34,211,238,0.65)] pointer-events-none"
            />
          )}

          <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
            {isTurn && turnTimerSeconds > 0 && turnExpiresAt && (
              <TurnTimerRing
                turnExpiresAt={turnExpiresAt}
                turnTimerSeconds={turnTimerSeconds}
                playSound
              />
            )}
            <div
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-base sm:text-lg border-2 border-white/85 shadow"
              style={{ background: `linear-gradient(135deg, ${player.avatarColor}, #0f172a)` }}
            >
              {player.avatar}
            </div>
          </div>

          <div className="text-left min-w-0">
            <div className="text-[11px] sm:text-sm font-bold text-white leading-tight max-w-[72px] sm:max-w-[96px] truncate flex items-center gap-1">
              {player.name}
              {!player.connected && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
            </div>

            <div className="flex items-center gap-1 mt-0.5">
              {player.hasCalledUno && (
                <span className="text-[9px] sm:text-[10px] font-display font-bold px-1.5 rounded bg-red-600 text-white animate-pulse">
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

            {/* Visual Fanned Face-Down Cards matching real card count (no numeric badge) */}
            {displayCardCount > 0 && (
              <div className="flex items-center pt-1 pl-0.5 max-w-[110px] sm:max-w-[140px] overflow-hidden">
                {Array.from({ length: displayCardCount }).map((_, i) => {
                  const mid = (displayCardCount - 1) / 2;
                  const rot = Math.max(-16, Math.min(16, (i - mid) * 3.5));
                  return (
                    <motion.div
                      key={i}
                      initial={{ y: 24, opacity: 0, scale: 0.5 }}
                      animate={{ y: 0, opacity: 1, scale: 1, rotate: rot }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                      className={`w-3.5 h-5 sm:w-4 sm:h-6 rounded-[3px] bg-[#141414] border border-white/95 shadow-sm shrink-0 flex items-center justify-center ${
                        i === 0 ? '' : overlapClass
                      }`}
                    >
                      <div className="w-2 h-2.5 rounded-[50%] bg-[#E52222] rotate-[22deg]" />
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>

        {isCatchable && (
          <motion.button
            initial={{ scale: 0.7 }}
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ repeat: Infinity, duration: 0.9 }}
            onClick={() => onCatchUno(player.id)}
            className="mt-1 px-3 py-1 rounded-full bg-rose-600 active:scale-95 text-white font-display font-bold text-xs shadow-lg border border-white cursor-pointer pointer-events-auto"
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
  winningThrowActive = false,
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
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [showCountdown, setShowCountdown] = useState(false);
  const [countdownTarget, setCountdownTarget] = useState<number | null>(null);
  const shuffleSoundPlayedRef = useRef<number | null>(null);

  useEffect(() => {
    if (state.countdownEndsAt && state.countdownEndsAt > Date.now()) {
      setCountdownTarget(state.countdownEndsAt);
      setShowCountdown(true);
      setNowTs(Date.now());
    }
  }, [state.countdownEndsAt]);

  useEffect(() => {
    if (!state.countdownEndsAt && !state.shuffleEndsAt && !state.dealingEndsAt) return;
    const tick = () => setNowTs(Date.now());
    tick();
    const id = setInterval(tick, 65);
    return () => clearInterval(id);
  }, [state.countdownEndsAt, state.shuffleEndsAt, state.dealingEndsAt]);

  const isCountingDown = Boolean(state.countdownEndsAt && nowTs < state.countdownEndsAt);
  const isShuffling = Boolean(
    state.countdownEndsAt &&
      state.shuffleEndsAt &&
      nowTs >= state.countdownEndsAt &&
      nowTs < state.shuffleEndsAt
  );
  const isDealing = Boolean(
    state.shuffleEndsAt &&
      state.dealingEndsAt &&
      nowTs >= state.shuffleEndsAt &&
      nowTs < state.dealingEndsAt
  );

  useEffect(() => {
    if (isShuffling && state.shuffleEndsAt && shuffleSoundPlayedRef.current !== state.shuffleEndsAt) {
      shuffleSoundPlayedRef.current = state.shuffleEndsAt;
      soundEngine.playShuffle();
    }
  }, [isShuffling, state.shuffleEndsAt]);

  const stepMs = state.players.length > 5 ? 100 : 140;
  const totalDealtCards =
    isCountingDown || isShuffling
      ? 0
      : isDealing && state.shuffleEndsAt
      ? Math.floor((nowTs - state.shuffleEndsAt) / stepMs) + 1
      : state.players.length * 7;

  const dealtCountForSeat = (seatIdx: number): number => {
    if (!isCountingDown && !isShuffling && !isDealing) return -1;
    if (isCountingDown || isShuffling) return 0;
    const n = state.players.length;
    if (n === 0) return 0;
    const rounds = Math.floor(totalDealtCards / n);
    const rem = totalDealtCards % n;
    return Math.min(7, rounds + (seatIdx < rem ? 1 : 0));
  };

  useEffect(() => {
    if (chatOpen) setLastSeenChatCount(chatMessages.length);
  }, [chatOpen, chatMessages.length]);

  const unreadCount = chatOpen ? 0 : Math.max(0, chatMessages.length - lastSeenChatCount);

  const me = state.players.find((p) => p.id === state.myId);
  const isMyTurn = !isCountingDown && !isShuffling && !isDealing && state.currentTurnPlayerId === state.myId;

  // Auto-sort local player's hand: Blue -> Red -> Green -> Yellow -> Wild
  const sortedHand = useMemo(() => sortHand(state.hand), [state.hand]);
  const myDealtLimit = me ? dealtCountForSeat(me.seatIndex) : -1;
  const visibleHand = useMemo(
    () => (myDealtLimit === -1 ? sortedHand : sortedHand.slice(0, myDealtLimit)),
    [sortedHand, myDealtLimit]
  );
  const canPlayAny = visibleHand.some((c) => isPlayableClient(c, state));

  const showDrawPin =
    !isCountingDown &&
    !isShuffling &&
    !isDealing &&
    isMyTurn &&
    !canPlayAny &&
    !state.pendingDrawnPlay &&
    !state.pendingChallenge &&
    !state.pendingSwapChoice;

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
    if (state.pendingDrawStack <= 0) return 0;
    let count = 0;
    for (let i = state.discardPile.length - 1; i >= 0; i--) {
      const v = state.discardPile[i].value;
      if (v === 'draw2' || v === 'wild4') {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }, [state.discardPile, state.pendingDrawStack]);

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
    ((sortedHand.length === 2 && isMyTurn && canPlayAny) ||
      (sortedHand.length === 1 && !me.hasCalledUno));

  const themes: TableTheme[] = ['royal', 'teal', 'emerald', 'mahogany'];
  const cycleTheme = () => {
    const next = themes[(themes.indexOf(tableTheme) + 1) % themes.length];
    onChangeTheme(next);
  };

  const activePlayerName =
    state.players.find((p) => p.id === state.currentTurnPlayerId)?.name || 'opponent';

  const renderSeat = (p: PlayerPublic) => {
    const dealtLimit = dealtCountForSeat(p.seatIndex);
    const displayCount = dealtLimit === -1 ? p.cardCount : Math.min(p.cardCount, dealtLimit);
    return (
      <OpponentSeat
        key={p.id}
        player={p}
        displayCardCount={displayCount}
        isTurn={!isCountingDown && !isShuffling && !isDealing && state.currentTurnPlayerId === p.id}
        isCatchable={state.unoVulnerablePlayerId === p.id}
        isSkipped={skippedPlayerId === p.id}
        isUnoBurst={unoBurstPlayerId === p.id}
        isBouncing={lastActionPlayerId === p.id}
        turnExpiresAt={state.turnExpiresAt}
        turnTimerSeconds={state.settings.turnTimerSeconds}
        is2v2={state.settings.mode === '2v2'}
        reaction={reactions.find((r) => r.playerId === p.id)}
        onCatchUno={onCatchUno}
      />
    );
  };

  // Separate opponents cleanly into distinct seats (never merged/overlapping)
  const isFourPlayer = opponents.length === 3;
  const topOpponents = isFourPlayer ? [opponents[1]] : opponents;
  const leftOpponent = isFourPlayer ? opponents[0] : null;
  const rightOpponent = isFourPlayer ? opponents[2] : null;

  return (
    <div className="relative h-full w-full flex flex-col justify-between overflow-hidden select-none">
      {/* Compact Top HUD */}
      <header className="relative z-20 flex items-center justify-between px-2.5 sm:px-5 py-2 bg-slate-950/75 md:bg-slate-950/40 md:backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <img
            src="/uno-logo.png"
            alt="UNO"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="h-7 sm:h-8 w-auto object-contain shrink-0 drop-shadow"
          />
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

      {/* Top Opponent Seats (1P centered, 2P Top-Left & Top-Right, 4P Top-Center, 5+P evenly spaced arc) */}
      <div
        className={`relative z-10 w-full flex flex-wrap items-start pt-2 sm:pt-3 px-3 sm:px-10 gap-2.5 sm:gap-5 ${
          opponents.length === 2 ? 'justify-between max-w-3xl mx-auto' : 'justify-center'
        }`}
      >
        {topOpponents.map(renderSeat)}
      </div>

      {/* Middle Arena: Optional Left/Right Seats (for 4-player) + Center Oval Tabletop */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-2 sm:px-6 py-2">
        {leftOpponent && (
          <div className="hidden md:flex items-center mr-4 lg:mr-8">{renderSeat(leftOpponent)}</div>
        )}

        {/* Mobile 4-player compact left/right row above center if needed */}
        <div className="flex flex-col items-center">
          {isFourPlayer && (
            <div className="flex md:hidden items-center justify-between w-full max-w-xs mb-2 gap-3">
              {leftOpponent && renderSeat(leftOpponent)}
              {rightOpponent && renderSeat(rightOpponent)}
            </div>
          )}

          <div
            className="relative w-[288px] h-[168px] sm:w-[480px] sm:h-[250px] rounded-[110px] sm:rounded-[135px] border-2 border-cyan-400/55 ring-1 ring-violet-500/45 table-rim bg-[#0b101d]/85 flex items-center justify-center gap-7 sm:gap-14 transition-colors duration-300"
          >
            {/* Reactive active-color center table halo (pure CSS, pointer-events-none) */}
            <div
              className="absolute inset-0 rounded-[108px] sm:rounded-[132px] pointer-events-none transition-all duration-300"
              style={{ background: colorStyle.haloBg }}
            />

            {/* Rotating neon direction ring indicator */}
            <motion.div
              animate={{ rotate: state.direction === 1 ? 360 : -360 }}
              transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
              className={`absolute inset-2 sm:inset-2.5 rounded-[104px] sm:rounded-[120px] border-2 border-dashed ${colorStyle.ring} opacity-65 pointer-events-none`}
            />

            {/* Direction badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/90 border border-amber-300/40 flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-white/95 shadow pointer-events-none">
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
            <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/90 border border-white/25 flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-white shadow pointer-events-none">
              <span className={`w-2.5 h-2.5 rounded-full ${colorStyle.bg} border border-white`} />
              {colorStyle.label}
              {state.pendingDrawStack > 0 && (
                <span className="ml-1 px-1.5 rounded bg-rose-600 text-white font-display">
                  +{state.pendingDrawStack}
                </span>
              )}
            </div>

            {/* 3D Stacked Draw Pile + Shuffle Riffle + Bouncing DRAW! Pin */}
            <div className="relative flex flex-col items-center">
              <AnimatePresence>
                {isShuffling && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute -top-9 z-30 px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-cyan-300/70 text-cyan-200 font-display font-bold text-[10px] sm:text-xs tracking-wider shadow-lg whitespace-nowrap pointer-events-none"
                  >
                    SHUFFLING...
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {showDrawPin && (
                  <motion.div
                    initial={{ opacity: 0, y: -12, scale: 0.8 }}
                    animate={{ opacity: 1, y: [0, -7, 0], scale: 1 }}
                    exit={{ opacity: 0, scale: 0.7 }}
                    transition={{
                      y: { repeat: Infinity, duration: 0.75, ease: 'easeInOut' },
                      opacity: { duration: 0.2 },
                    }}
                    className="absolute -top-11 z-30 flex flex-col items-center pointer-events-none"
                  >
                    <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-rose-600 to-amber-500 border-2 border-white text-white font-display font-extrabold text-[11px] sm:text-xs shadow-[0_0_18px_rgba(251,191,36,0.9)] whitespace-nowrap">
                      DRAW!
                    </span>
                    <ArrowDown className="w-4 h-4 text-amber-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] -mt-0.5" />
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="hidden sm:block absolute -inset-2.5 rounded-2xl bg-black/35 border border-amber-300/20 shadow-inner pointer-events-none" />

              {isShuffling ? (
                <div className="relative flex items-center justify-center">
                  <motion.div
                    animate={{
                      x: [0, -34, 0, -28, 0, -20, 0],
                      rotate: [0, -10, 0, -8, 0, -6, 0],
                    }}
                    transition={{ duration: 1.05, ease: 'easeInOut' }}
                    className="relative z-10"
                  >
                    <UnoCard faceDown size="md" />
                  </motion.div>
                  <motion.div
                    animate={{
                      x: [0, 34, 0, 28, 0, 20, 0],
                      rotate: [0, 10, 0, 8, 0, 6, 0],
                    }}
                    transition={{ duration: 1.05, ease: 'easeInOut' }}
                    className="absolute inset-0 z-20"
                  >
                    <UnoCard faceDown size="md" />
                  </motion.div>
                </div>
              ) : (
                <motion.div
                  key={`deck_${shuffleKey}`}
                  animate={shuffleKey > 0 ? { rotate: [0, -6, 6, -4, 4, 0], scale: [1, 1.05, 1] } : undefined}
                  transition={{ duration: 0.45 }}
                  className="relative"
                >
                  <div className="absolute top-1.5 left-1.5 opacity-60 pointer-events-none">
                    <UnoCard faceDown size="md" />
                  </div>
                  <motion.div whileTap={isMyTurn ? { scale: 0.94 } : undefined} className="relative">
                    <UnoCard
                      faceDown
                      size="md"
                      onClick={isMyTurn ? onDrawCard : undefined}
                      className={
                        showDrawPin || (isMyTurn && state.pendingDrawStack > 0)
                          ? 'ring-4 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.9)] animate-pulse'
                          : isMyTurn
                          ? 'ring-2 ring-amber-200/70'
                          : ''
                      }
                    />
                    <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 border border-white/35 text-[10px] sm:text-[11px] font-display font-bold text-white shadow pointer-events-none">
                      {state.drawPileCount}
                    </span>
                  </motion.div>
                </motion.div>
              )}
            </div>

            {/* Visible Thrown / Discard Pile */}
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
                    animate={
                      isTop && winningThrowActive
                        ? {
                            scale: [1, 1.45, 1.38, 1.06],
                            x: [0, -8, 8, -5, 5, 0],
                            y: [0, -14, -10, -3],
                            rotate: [0, -8, 8, card.rotation || 0],
                            opacity: 1,
                          }
                        : {
                            scale: isTop ? 1.04 : 0.96,
                            x: isPartOfStack ? stackFanPos * 12 : isTop ? 0 : card.offsetX || 0,
                            y: isPartOfStack ? stackFanPos * -5 - 4 : isTop ? -3 : card.offsetY || 0,
                            opacity: isTop || isPartOfStack ? 1 : 0.88,
                            rotate: isPartOfStack ? stackFanPos * 8 : card.rotation || 0,
                          }
                    }
                    transition={
                      isTop && winningThrowActive
                        ? { duration: 0.75, ease: 'easeOut' }
                        : { type: 'spring', stiffness: 350, damping: 22 }
                    }
                    style={{ zIndex: isTop && winningThrowActive ? 45 : idx + 1 }}
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                  >
                    <UnoCard
                      card={card}
                      size="md"
                      sevenZeroActive={state.settings.sevenZero}
                      chosenColor={isTop ? state.activeColor : undefined}
                    />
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
        </div>

        {rightOpponent && (
          <div className="hidden md:flex items-center ml-4 lg:ml-8">{renderSeat(rightOpponent)}</div>
        )}

        {/* 2v2 Teammate Hand Peek */}
        {state.settings.mode === '2v2' && state.teammateHand && (
          <div className="hidden lg:flex flex-col items-start gap-1 absolute left-4 bottom-2 bg-slate-950/60 backdrop-blur-md p-2.5 rounded-2xl border border-sky-400/30 max-w-[190px]">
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
            className="md:hidden fixed top-14 right-3 z-50 pointer-events-auto p-2 rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl flex flex-wrap gap-1.5 max-w-[240px]"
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

      {/* Bottom Controls + Sorted Player Hand with Active Turn Aura */}
      <div
        className={`relative z-20 pointer-events-auto pt-1 pb-safe px-2 flex flex-col items-center gap-1.5 transition-all ${
          isMyTurn ? 'border-t border-amber-300/35 bg-gradient-to-t from-amber-500/10 via-cyan-500/5 to-transparent' : ''
        }`}
      >
        {/* Smooth pulsing golden/cyan aura glow behind hand when it's MY turn */}
        {isMyTurn && (
          <motion.div
            animate={{ opacity: [0.35, 0.7, 0.35] }}
            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
            className="absolute inset-x-8 bottom-4 h-28 rounded-full bg-gradient-to-r from-amber-400/25 via-cyan-400/25 to-amber-400/25 blur-2xl pointer-events-none"
          />
        )}

        {/* Thumb-friendly Action Row */}
        <div className="relative z-10 w-full max-w-4xl flex items-center justify-between gap-2 px-1">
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

        {/* YOUR TURN! Pill directly above cards */}
        <LocalTurnPill
          turnExpiresAt={state.turnExpiresAt}
          turnTimerSeconds={state.settings.turnTimerSeconds}
          pendingDrawStack={state.pendingDrawStack}
          isMyTurn={isMyTurn}
          activePlayerName={activePlayerName}
        />

        {/* Auto-Sorted Hand (Blue -> Red -> Green -> Yellow -> Wild) */}
        <div className="relative z-10 w-full flex items-end justify-start sm:justify-center overflow-x-auto no-scrollbar pt-8 pb-3 px-4 sm:px-6 min-h-[144px] sm:min-h-[180px]">
          <div className="flex items-end mx-auto">
            <AnimatePresence mode="popLayout">
              {visibleHand.map((card, idx) => {
                const playable = !isCountingDown && !isShuffling && !isDealing && isPlayableClient(card, state);
                const mid = (visibleHand.length - 1) / 2;
                const offset = idx - mid;
                const angle = Math.max(-14, Math.min(14, offset * 1.8));
                const lift = Math.abs(offset) * 1.2;
                const overlap =
                  visibleHand.length > 10 ? '-ml-6 sm:-ml-8' : '-ml-4 sm:-ml-6';

                return (
                  <motion.div
                    key={card.id}
                    layout
                    initial={{ y: -150, scale: 0.48, rotateY: 180, opacity: 0 }}
                    animate={{
                      y: lift,
                      scale: 1,
                      rotateY: 0,
                      opacity: 1,
                      rotate: angle,
                    }}
                    whileHover={{ zIndex: 50 }}
                    exit={{ y: -110, scale: 0.7, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 23 }}
                    className={`${idx === 0 ? '' : overlap} shrink-0 hover:z-50`}
                    style={{ zIndex: idx + 1 }}
                  >
                    <UnoCard
                      card={card}
                      size="md"
                      playable={playable}
                      dimmed={!isCountingDown && !isShuffling && !isDealing && isMyTurn && !playable}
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
      </div>

      {/* 5-Second Pre-Deal Countdown Overlay */}
      <AnimatePresence>
        {showCountdown && countdownTarget && (
          <StartCountdownOverlay
            countdownEndsAt={countdownTarget}
            onDone={() => setShowCountdown(false)}
          />
        )}
      </AnimatePresence>

      {/* 7-SWAP Player Picker Modal with Exact Card Counts */}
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
              <div className="flex items-center justify-center gap-2 text-sky-300 font-display text-lg sm:text-xl font-bold text-center">
                <ArrowLeftRight className="w-5 h-5 shrink-0" />
                7 SWAP — Choose Player to Swap Hands With
              </div>
              <p className="text-xs text-white/65 text-center">
                Pick any opponent to exchange your entire hand with theirs.
              </p>

              <div className="space-y-2.5 overflow-y-auto pr-1">
                {opponents.map((p) => {
                  const isOneCard = p.cardCount === 1;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onChooseSwapTarget(p.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl border active:scale-95 transition cursor-pointer ${
                        isOneCard
                          ? 'bg-rose-500/15 border-rose-400/70 hover:bg-rose-500/25'
                          : 'bg-white/10 border-white/15 hover:bg-sky-500/25 hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center text-xl border-2 border-white/80 shadow shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${p.avatarColor}, #0f172a)`,
                          }}
                        >
                          {p.avatar}
                        </div>
                        <div className="text-left min-w-0">
                          <div className="font-bold text-white text-sm truncate">{p.name}</div>
                          <div
                            className={`text-xs font-display font-bold ${
                              isOneCard ? 'text-rose-300' : 'text-amber-300'
                            }`}
                          >
                            {p.cardCount} {p.cardCount === 1 ? 'Card (UNO!)' : 'Cards'}
                          </div>
                        </div>
                      </div>

                      <span className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-display font-bold text-xs shadow flex items-center gap-1 shrink-0">
                        ⇄ Swap
                      </span>
                    </button>
                  );
                })}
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
