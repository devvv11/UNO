import React from 'react';
import { motion } from 'framer-motion';
import { Trophy, RotateCcw, LogOut, Sparkles, Clock } from 'lucide-react';
import { WinnerInfo } from '../types';

interface PostGameProps {
  winner: WinnerInfo;
  myId: string;
  onRematch: () => void;
  onLeave: () => void;
}

export const PostGame: React.FC<PostGameProps> = ({ winner, myId, onRematch, onLeave }) => {
  const iWon = winner.winnerIds.includes(myId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 md:backdrop-blur-md p-4">
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 24 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.8)] overflow-hidden"
      >
        {/* Header Podium */}
        <div
          className={`px-6 py-6 text-center relative overflow-hidden ${
            iWon
              ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
              : 'bg-gradient-to-r from-indigo-600 via-blue-600 to-purple-600'
          }`}
        >
          <div className="flex justify-center mb-2">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shadow-inner border border-white/40">
              {winner.reason === 'time_up' ? (
                <Clock className="w-9 h-9 text-white" />
              ) : (
                <Trophy className="w-9 h-9 text-white" />
              )}
            </div>
          </div>
          <h2 className="font-display text-3xl font-bold text-white drop-shadow">
            {iWon ? 'VICTORY!' : 'ROUND COMPLETE'}
          </h2>
          <p className="text-white/90 text-sm font-semibold mt-1 flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {winner.winningTeam !== undefined
              ? `Team ${winner.winningTeam + 1} Wins!`
              : `${winner.scores.find((s) => s.isWinner)?.name || 'Player'} Wins!`}
            {winner.reason === 'time_up' ? ' (3-Min Time Up — Lowest Points)' : ''}
          </p>
        </div>

        {/* Scoreboard */}
        <div className="p-5 sm:p-6 space-y-2.5 max-h-[50vh] overflow-y-auto">
          {winner.scores.map((s, idx) => (
            <div
              key={s.playerId}
              className={`flex items-center justify-between px-4 py-3 rounded-2xl border ${
                s.isWinner
                  ? 'bg-amber-500/15 border-amber-400/50'
                  : 'bg-white/5 border-white/10'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-display font-bold text-lg w-5 text-white/60">#{idx + 1}</span>
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 border-white/40 shadow"
                  style={{ backgroundColor: s.avatarColor }}
                >
                  {s.avatar}
                </div>
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    {s.name}
                    {s.playerId === myId && (
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-white/15 text-white/80">
                        You
                      </span>
                    )}
                    {s.isWinner && (
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold">
                        Winner
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-white/60">
                    {s.cardsRemaining} cards left • {s.roundsWon} {s.roundsWon === 1 ? 'win' : 'wins'}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="font-display font-bold text-lg text-amber-300">{s.handPoints} pts</div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex items-center gap-3">
          <button
            onClick={onLeave}
            className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
          <button
            onClick={onRematch}
            className="flex-[2] py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:brightness-110 active:scale-95 text-white font-display font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 transition cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            Instant Rematch
          </button>
        </div>
      </motion.div>
    </div>
  );
};
