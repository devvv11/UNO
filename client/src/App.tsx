import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CardColor,
  ChatMessage,
  ClientGameState,
  GameEffectEvent,
  ReactionEvent,
  RoomSettings,
  TableTheme,
} from './types';
import { getSavedRoom, getSessionToken, saveActiveRoom, socket } from './socket';
import { soundEngine } from './utils/sounds';
import { Lobby } from './components/Lobby';
import { Table } from './components/Table';
import { ActiveBanner, EffectsOverlay } from './components/Effects';
import { PostGame } from './components/PostGame';
import { LoadingScreen } from './components/LoadingScreen';

function parseInviteCode(): string {
  const match = window.location.pathname.match(/^\/join\/([A-Za-z0-9]{4,8})/i);
  if (match) return match[1].toUpperCase();
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') || '').toUpperCase();
}

export const App: React.FC = () => {
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tableTheme, setTableTheme] = useState<TableTheme>(
    () => (localStorage.getItem('uno_table_theme') as TableTheme) || 'royal'
  );
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [banner, setBanner] = useState<ActiveBanner | null>(null);
  const [shockwaveKey, setShockwaveKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [reverseSweepKey, setReverseSweepKey] = useState(0);
  const [vortexKey, setVortexKey] = useState(0);
  const [swapTrailKey, setSwapTrailKey] = useState(0);
  const [penaltyBurst, setPenaltyBurst] = useState<{ key: number; amount: number } | null>(null);
  const [lastActionPlayerId, setLastActionPlayerId] = useState<string | null>(null);
  const [skippedPlayerId, setSkippedPlayerId] = useState<string | null>(null);
  const [unoBurstPlayerId, setUnoBurstPlayerId] = useState<string | null>(null);
  const [confettiActive, setConfettiActive] = useState(false);
  const [winningThrowActive, setWinningThrowActive] = useState(false);
  const [showPostGame, setShowPostGame] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(15);

  const initialCode = useRef(parseInviteCode());
  const bannerTimer = useRef<number | null>(null);
  const stateRef = useRef<ClientGameState | null>(null);
  stateRef.current = gameState;

  const showBanner = useCallback((b: Omit<ActiveBanner, 'id'>, duration = 1800) => {
    if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
    setBanner({ ...b, id: `${Date.now()}_${Math.random()}` });
    bannerTimer.current = window.setTimeout(() => {
      setBanner(null);
    }, duration);
  }, []);

  const changeTheme = (t: TableTheme) => {
    setTableTheme(t);
    localStorage.setItem('uno_table_theme', t);
  };

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  // Smooth initial loading sequence synced with socket connection
  useEffect(() => {
    const p1 = window.setTimeout(() => setLoadProgress(55), 250);
    const p2 = window.setTimeout(() => setLoadProgress(88), 650);
    const p3 = window.setTimeout(() => {
      setLoadProgress(100);
      window.setTimeout(() => setLoading(false), 320);
    }, 1150);
    return () => {
      window.clearTimeout(p1);
      window.clearTimeout(p2);
      window.clearTimeout(p3);
    };
  }, []);

  useEffect(() => {
    const tryReconnect = () => {
      const savedRoom = getSavedRoom();
      if (savedRoom) {
        socket.emit(
          'room:reconnect',
          { roomCode: savedRoom, sessionToken: getSessionToken() },
          (res: { ok: boolean }) => {
            if (!res?.ok) {
              saveActiveRoom(null);
            }
          }
        );
      }
    };

    if (socket.connected) tryReconnect();
    socket.on('connect', tryReconnect);

    socket.on('room:state', (nextState: ClientGameState) => {
      setGameState(nextState);
      setError(null);
      saveActiveRoom(nextState.roomCode);
      if (nextState.phase !== 'post_game') {
        setConfettiActive(false);
        setWinningThrowActive(false);
        setShowPostGame(false);
      }
    });

    socket.on('room:error', (payload: { message: string }) => {
      setError(payload.message);
      setTimeout(() => setError(null), 3500);
    });

    socket.on('social:reaction', (evt: ReactionEvent) => {
      setReactions((prev) => [...prev.filter((r) => r.playerId !== evt.playerId), evt]);
    });

    socket.on('social:chat', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-80), msg]);
    });

    socket.on('game:event', (evt: GameEffectEvent) => {
      const players = stateRef.current?.players || [];
      const nameOf = (id: string) => players.find((p) => p.id === id)?.name || 'Player';

      switch (evt.type) {
        case 'deal':
          soundEngine.playShuffle();
          soundEngine.playCardFlip();
          break;
        case 'card_played':
          soundEngine.playCardSnap();
          setLastActionPlayerId(evt.playerId);
          window.setTimeout(() => setLastActionPlayerId(null), 500);
          if (evt.card.value === 'draw2' || evt.card.value === 'wild4') {
            soundEngine.playStackChime(evt.card.value === 'wild4' ? 4 : 2);
            setShockwaveKey((k) => k + 1);
            setShakeKey((k) => k + 1);
          }
          if (evt.jumpIn) {
            showBanner({
              kind: 'uno',
              title: 'JUMP-IN!',
              subtitle: `${nameOf(evt.playerId)} jumped in!`,
              color: 'bg-gradient-to-r from-sky-500 to-indigo-600',
            });
          }
          break;
        case 'card_drawn':
          soundEngine.playCardFlip();
          break;
        case 'skip':
          soundEngine.playSkipBuzzer();
          setSkippedPlayerId(evt.targetPlayerId);
          window.setTimeout(() => setSkippedPlayerId(null), 1300);
          showBanner({
            kind: 'skip',
            title: 'SKIPPED!',
            subtitle: `${nameOf(evt.targetPlayerId)} loses a turn`,
            color: 'bg-gradient-to-r from-rose-600 to-red-700',
          });
          break;
        case 'reverse':
          soundEngine.playReverseSwoosh();
          setReverseSweepKey((k) => k + 1);
          showBanner({
            kind: 'reverse',
            title: evt.actedAsSkip ? 'REVERSE (SKIP)!' : 'REVERSE!',
            subtitle: evt.direction === 1 ? 'Direction: Clockwise' : 'Direction: Counter-CW',
            color: 'bg-gradient-to-r from-indigo-500 to-purple-600',
          });
          break;
        case 'draw_penalty':
          soundEngine.playStackChime(evt.amount);
          setShockwaveKey((k) => k + 1);
          setShakeKey((k) => k + 1);
          setPenaltyBurst({ key: Date.now(), amount: evt.amount });
          showBanner({
            kind: 'penalty',
            title: `+${evt.amount} CARDS!`,
            subtitle: `${nameOf(evt.targetPlayerId)} draws ${evt.amount}`,
            color: 'bg-gradient-to-r from-orange-500 to-red-600',
          });
          break;
        case 'uno_called':
          soundEngine.playUnoCall();
          setShockwaveKey((k) => k + 1);
          setUnoBurstPlayerId(evt.playerId);
          window.setTimeout(() => setUnoBurstPlayerId(null), 1500);
          showBanner({
            kind: 'uno',
            title: 'UNO!',
            subtitle: `${nameOf(evt.playerId)} has 1 card left!`,
            color: 'bg-gradient-to-r from-red-500 via-amber-500 to-yellow-500',
          });
          break;
        case 'uno_caught':
          soundEngine.playCatchPenalty();
          setShakeKey((k) => k + 1);
          setUnoBurstPlayerId(evt.targetPlayerId);
          window.setTimeout(() => setUnoBurstPlayerId(null), 1500);
          showBanner({
            kind: 'catch',
            title: 'CAUGHT! +2',
            subtitle: `${nameOf(evt.byPlayerId)} caught ${nameOf(evt.targetPlayerId)}!`,
            color: 'bg-gradient-to-r from-rose-600 to-pink-600',
          });
          break;
        case 'challenge_result':
          setShakeKey((k) => k + 1);
          if (evt.wasIllegal) {
            soundEngine.playUnoCall();
            showBanner({
              kind: 'challenge',
              title: 'BLUFF CAUGHT!',
              subtitle: `${nameOf(evt.offenderId)} draws +${evt.penaltyAmount}!`,
              color: 'bg-gradient-to-r from-emerald-500 to-teal-600',
            });
          } else {
            soundEngine.playCatchPenalty();
            showBanner({
              kind: 'challenge',
              title: 'CHALLENGE FAILED!',
              subtitle: `${nameOf(evt.challengerId)} draws +${evt.penaltyAmount}!`,
              color: 'bg-gradient-to-r from-rose-600 to-red-700',
            });
          }
          break;
        case 'deck_reshuffled':
          soundEngine.playShuffle();
          setShuffleKey((k) => k + 1);
          showBanner({
            kind: 'reshuffle',
            title: 'DECK RESHUFFLED',
            color: 'bg-gradient-to-r from-slate-700 to-slate-800',
          });
          break;
        case 'swap_hands':
          soundEngine.playSwapWhoosh();
          setShockwaveKey((k) => k + 1);
          setSwapTrailKey((k) => k + 1);
          showBanner({
            kind: 'swap',
            title: 'HANDS SWAPPED!',
            subtitle: `${nameOf(evt.playerAId)} swapped hands with ${nameOf(evt.playerBId)}!`,
            color: 'bg-gradient-to-r from-sky-500 to-cyan-600',
          }, 2400);
          break;
        case 'rotate_hands':
          soundEngine.playSwapWhoosh();
          setShockwaveKey((k) => k + 1);
          setVortexKey((k) => k + 1);
          showBanner({
            kind: 'rotate',
            title: '0 PLAYED — HANDS ROTATED!',
            subtitle: evt.direction === 1 ? 'All hands shifted clockwise' : 'All hands shifted counter-clockwise',
            color: 'bg-gradient-to-r from-violet-500 to-fuchsia-600',
          }, 2200);
          break;
        case 'game_over':
          soundEngine.playVictoryFanfare();
          setConfettiActive(true);
          if (evt.winner.reason === 'empty_hand') {
            setWinningThrowActive(true);
            setShockwaveKey((k) => k + 1);
            setShakeKey((k) => k + 1);
            window.setTimeout(() => {
              setWinningThrowActive(false);
              setShowPostGame(true);
            }, 1250);
          } else {
            setShowPostGame(true);
          }
          break;
      }
    });

    return () => {
      socket.off('connect', tryReconnect);
      socket.off('room:state');
      socket.off('room:error');
      socket.off('social:reaction');
      socket.off('social:chat');
      socket.off('game:event');
    };
  }, [showBanner]);

  const handleCreateRoom = (playerName: string, avatar: string, avatarColor: string) => {
    socket.emit(
      'room:create',
      { playerName, avatar, avatarColor, sessionToken: getSessionToken() },
      (res: { ok: boolean; error?: string; roomCode?: string }) => {
        if (!res.ok) {
          setError(res.error || 'Failed to create room');
        } else if (res.roomCode) {
          saveActiveRoom(res.roomCode);
          setChatMessages([]);
        }
      }
    );
  };

  const handleJoinRoom = (
    roomCode: string,
    playerName: string,
    avatar: string,
    avatarColor: string
  ) => {
    socket.emit(
      'room:join',
      { roomCode, playerName, avatar, avatarColor, sessionToken: getSessionToken() },
      (res: { ok: boolean; error?: string; roomCode?: string }) => {
        if (!res.ok) {
          setError(res.error || 'Failed to join room');
        } else if (res.roomCode) {
          saveActiveRoom(res.roomCode);
          setChatMessages([]);
        }
      }
    );
  };

  const handleLeave = () => {
    socket.emit('room:leave');
    saveActiveRoom(null);
    setGameState(null);
    setConfettiActive(false);
    setWinningThrowActive(false);
    setShowPostGame(false);
    setChatMessages([]);
  };

  const isTablePhase = gameState && gameState.phase !== 'lobby';
  const tableClass = isTablePhase ? 'table-custom-bg' : `table-${tableTheme}`;

  return (
    <motion.div
      animate={shakeKey > 0 ? { x: [0, -8, 8, -5, 5, 0], y: [0, 4, -4, 2, -2, 0] } : undefined}
      transition={{ duration: 0.35 }}
      className={`relative h-[100dvh] w-screen overflow-hidden ${tableClass}`}
    >
      {/* Contrast & vignette overlay (z-0 pointer-events-none, pure CSS) */}
      {isTablePhase ? (
        <>
          <div className="absolute inset-0 z-0 bg-black/20 pointer-events-none" />
          <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_45%,transparent_38%,rgba(0,0,0,0.48)_100%)] pointer-events-none" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 z-0 arcade-mesh pointer-events-none" />
          <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_45%,rgba(34,211,238,0.06)_0%,transparent_52%,rgba(0,0,0,0.58)_100%)] pointer-events-none" />
        </>
      )}

      {/* Effects & Confetti */}
      <EffectsOverlay
        banner={banner}
        shockwaveKey={shockwaveKey}
        reverseSweepKey={reverseSweepKey}
        vortexKey={vortexKey}
        swapTrailKey={swapTrailKey}
        penaltyBurst={penaltyBurst}
        confettiActive={confettiActive}
      />

      {/* Animated UNO Loading Screen */}
      <AnimatePresence>
        {loading && <LoadingScreen progress={loadProgress} />}
      </AnimatePresence>

      {/* Main View */}
      <div className="relative z-10 h-full w-full pointer-events-auto">
        {!gameState || gameState.phase === 'lobby' ? (
          <Lobby
            state={gameState}
            initialRoomCode={initialCode.current}
            tableTheme={tableTheme}
            onChangeTheme={changeTheme}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onUpdateSettings={(patch: Partial<RoomSettings>) =>
              socket.emit('room:updateSettings', { settings: patch })
            }
            onSwapSeat={() => socket.emit('room:swapSeat')}
            onStartGame={() =>
              socket.emit('game:start', (res: { ok: boolean; error?: string }) => {
                if (res && !res.ok && res.error) setError(res.error);
              })
            }
            onLeaveRoom={handleLeave}
            error={error}
          />
        ) : (
          <Table
            state={gameState}
            tableTheme={tableTheme}
            onChangeTheme={changeTheme}
            muted={muted}
            onToggleMute={toggleMute}
            reactions={reactions}
            chatMessages={chatMessages}
            shuffleKey={shuffleKey}
            lastActionPlayerId={lastActionPlayerId}
            skippedPlayerId={skippedPlayerId}
            unoBurstPlayerId={unoBurstPlayerId}
            winningThrowActive={winningThrowActive}
            onPlayCard={(cardId, chosenColor?: CardColor, discardAll?: boolean) =>
              socket.emit('game:playCard', { cardId, chosenColor, discardAll })
            }
            onDrawCard={() => socket.emit('game:drawCard')}
            onPlayDrawnCard={(play, chosenColor) =>
              socket.emit('game:playDrawnCard', { play, chosenColor })
            }
            onCallUno={() => socket.emit('game:callUno')}
            onCatchUno={(targetPlayerId) => socket.emit('game:catchUno', { targetPlayerId })}
            onRespondChallenge={(challenge) =>
              socket.emit('game:respondChallenge', { challenge })
            }
            onChooseSwapTarget={(targetPlayerId) =>
              socket.emit('game:chooseSwapTarget', { targetPlayerId })
            }
            onSendReaction={(content) => socket.emit('social:reaction', { content })}
            onSendChat={(message) => socket.emit('social:chat', { message })}
            onLeave={handleLeave}
          />
        )}

        {gameState?.phase === 'post_game' && gameState.winner && showPostGame && (
          <PostGame
            winner={gameState.winner}
            myId={gameState.myId}
            onRematch={() => socket.emit('game:rematch')}
            onLeave={handleLeave}
          />
        )}
      </div>
    </motion.div>
  );
};
