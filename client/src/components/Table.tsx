import React, { useEffect, useMemo, useState } from 'react';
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

const QUICK_REACTIONS = ['😂', '😭', '😡', '😱', '👏', 'Hurry up!', 'Oops!', 'GG!'];

const ACTIVE_COLOR_STYLES: Record<CardColor, { ring: string; bg: string; label: string }> = {
  red: { ring: 'border-rose-400/70 shadow-rose-500/30', bg: 'bg-rose-500', label: 'Red' },
  blue: { ring: 'border-sky-400/70 shadow-sky-500/30', bg: 'bg-sky-500', label: 'Blue' },
  green: { ring: 'border-emerald-400/70 shadow-emerald-500/30', bg: 'bg-emerald-500', label: 'Green' },
  yellow: { ring: 'border-amber-300/80 shadow-amber-400/30', bg: 'bg-amber-400', label: 'Yellow' },
};

interface TableProps {
  state: ClientGameState;
  tableTheme: TableTheme;
  onChangeTheme: (theme: TableTheme) => void;
  muted: boolean;
  onToggleMute: () => void;
  reactions: ReactionEvent[];
  chatMessages: ChatMessage[];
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

export const Table: React.FC<TableProps> = ({
  state,
  tableTheme,
  onChangeTheme,
  muted,
  onToggleMute,
  reactions,
  chatMessages,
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

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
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

  // Turn timer progress (0 to 1)
  const turnProgress = useMemo(() => {
    if (!state.turnExpiresAt || state.settings.turnTimerSeconds === 0) return 0;
    const remaining = Math.max(0, state.turnExpiresAt - now);
    return Math.min(1, remaining / (state.settings.turnTimerSeconds * 1000));
  }, [state.turnExpiresAt, state.settings.turnTimerSeconds, now]);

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

  return (
    <div className="relative h-full w-full flex flex-col justify-between overflow-hidden select-none">
      {/* Top HUD */}
      <header className="relative z-20 flex items-center justify-between px-3 sm:px-5 py-2.5 bg-slate-950/35 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm tracking-wider">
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
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/80 text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1 animate-pulse">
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
          const isSwapTarget = state.pendingSwapChoice;
          const recentReaction = reactions.find(
            (r) => r.playerId === p.id && now - r.timestamp < 3200
          );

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

              <motion.button
                type="button"
                disabled={!isSwapTarget}
                onClick={() => isSwapTarget && onChooseSwapTarget(p.id)}
                animate={isTurn ? { scale: 1.06 } : { scale: 1 }}
                className={`relative flex items-center gap-2 px-2.5 py-1.5 rounded-2xl backdrop-blur-md border transition ${
                  isTurn
                    ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
                    : 'bg-slate-950/45 border-white/15'
                } ${isSwapTarget ? 'ring-2 ring-sky-400 cursor-pointer hover:bg-sky-500/25' : ''}`}
              >
                {/* Avatar with turn countdown ring */}
                <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center">
                  {isTurn && state.settings.turnTimerSeconds > 0 && (
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke="rgba(255,255,255,0.18)"
                        strokeWidth="3"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="3"
                        strokeDasharray={100}
                        strokeDashoffset={100 * (1 - turnProgress)}
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                  <div
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-base sm:text-lg border-2 border-white/70 shadow"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.avatar}
                  </div>
                </div>

                <div className="text-left">
                  <div className="text-xs sm:text-sm font-bold text-white leading-tight max-w-[76px] truncate flex items-center gap-1">
                    {p.name}
                    {!p.connected && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] font-display font-bold px-1.5 py-0.2 rounded bg-white/15 text-amber-200">
                      {p.cardCount} {p.cardCount === 1 ? 'card' : 'cards'}
                    </span>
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
              </motion.button>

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

      {/* Center Oval Tabletop: Draw Pile + Direction Ring + Discard Pile */}
      <div className="relative flex-1 flex items-center justify-center px-4">
        <div
          className={`relative w-[290px] h-[175px] sm:w-[440px] sm:h-[230px] rounded-[120px] border-4 ${colorStyle.ring} bg-black/20 backdrop-blur-sm shadow-[inset_0_0_50px_rgba(0,0,0,0.45),0_15px_50px_rgba(0,0,0,0.35)] flex items-center justify-center gap-6 sm:gap-12 transition-colors duration-300`}
        >
          {/* Rotating direction ring indicator */}
          <motion.div
            animate={{ rotate: state.direction === 1 ? 360 : -360 }}
            transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
            className="absolute inset-2 rounded-[112px] border-2 border-dashed border-white/15 pointer-events-none"
          />

          {/* Direction badge */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-900/90 border border-white/20 flex items-center gap-1.5 text-[11px] font-bold text-white/90 shadow">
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

          {/* Active color pill */}
          <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-900/90 border border-white/20 flex items-center gap-1.5 text-[11px] font-bold text-white shadow">
            <span className={`w-3 h-3 rounded-full ${colorStyle.bg} border border-white`} />
            {colorStyle.label}
            {state.pendingDrawStack > 0 && (
              <span className="ml-1 px-1.5 rounded bg-rose-600 text-white font-display">
                +{state.pendingDrawStack}
              </span>
            )}
          </div>

          {/* 3D Stacked Draw Pile */}
          <div className="relative">
            <div className="absolute top-1.5 left-1.5 opacity-60 pointer-events-none">
              <UnoCard faceDown size="md" />
            </div>
            <div className="absolute top-0.75 left-0.75 opacity-80 pointer-events-none">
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
                    ? 'ring-3 ring-amber-300 shadow-[0_0_25px_rgba(251,191,36,0.65)]'
                    : ''
                }
              />
              <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 border border-white/30 text-[11px] font-display font-bold text-white shadow">
                {state.drawPileCount}
              </span>
            </motion.div>
          </div>

          {/* Messy / Organic Discard Pile */}
          <div className="relative w-20 h-28 sm:w-24 sm:h-36 flex items-center justify-center">
            {state.discardPile.map((card, idx) => {
              const isTop = idx === state.discardPile.length - 1;
              return (
                <motion.div
                  key={card.id}
                  initial={isTop ? { scale: 1.3, y: -30, opacity: 0.5 } : false}
                  animate={{ scale: 1, y: 0, opacity: 1, rotate: card.rotation || 0 }}
                  transition={{ type: 'spring', stiffness: 340, damping: 22 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <UnoCard card={card} size="md" />
                </motion.div>
              );
            })}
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

      {/* Action Prompts (Draw & Play, Wild +4 Challenge, 7-0 Swap) */}
      <AnimatePresence>
        {state.pendingDrawnPlay && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="relative z-30 mx-auto mb-2 px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-amber-400/60 shadow-2xl flex items-center gap-3"
          >
            <UnoCard card={state.pendingDrawnPlay} size="sm" />
            <div className="text-xs sm:text-sm font-bold text-white">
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

        {state.pendingSwapChoice && (
          <motion.div
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="relative z-30 mx-auto mb-2 px-4 py-2 rounded-full bg-sky-600 text-white font-display font-bold text-sm shadow-lg"
          >
            7-0 Rule: Tap an opponent above to swap hands!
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
                className="px-2.5 py-1 rounded-full bg-slate-950/50 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white whitespace-nowrap transition cursor-pointer"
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

        {/* Fanned Hand */}
        <div className="relative w-full flex items-end justify-center overflow-x-auto no-scrollbar pt-6 pb-2 px-6 min-h-[135px] sm:min-h-[168px]">
          <div className="flex items-end justify-center">
            {state.hand.map((card, idx) => {
              const playable = isPlayableClient(card, state);
              const mid = (state.hand.length - 1) / 2;
              const offset = idx - mid;
              const angle = Math.max(-18, Math.min(18, offset * 2.2));
              const lift = Math.abs(offset) * 1.6;
              const overlap = state.hand.length > 10 ? '-ml-9 sm:-ml-10' : '-ml-6 sm:-ml-7';

              return (
                <div
                  key={card.id}
                  className={idx === 0 ? '' : overlap}
                  style={{
                    transform: `rotate(${angle}deg) translateY(${lift}px)`,
                    zIndex: idx + 1,
                  }}
                >
                  <UnoCard
                    card={card}
                    size="md"
                    playable={playable}
                    dimmed={isMyTurn && !playable}
                    tiltEnabled={playable}
                    onClick={() => handleCardClick(card)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Local player turn indicator */}
        <div className="text-xs font-bold text-white/80 flex items-center gap-2">
          {isMyTurn ? (
            <span className="px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 font-display font-bold shadow animate-pulse">
              YOUR TURN {state.pendingDrawStack > 0 ? `(Stack or Draw +${state.pendingDrawStack})` : ''}
            </span>
          ) : (
            <span className="px-3 py-0.5 rounded-full bg-slate-950/50 text-white/70">
              Waiting for{' '}
              {state.players.find((p) => p.id === state.currentTurnPlayerId)?.name || 'opponent'}...
            </span>
          )}
        </div>
      </div>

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
                <div className="text-xs text-white/40 text-center mt-8">
                  Say hello to the table!
                </div>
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
