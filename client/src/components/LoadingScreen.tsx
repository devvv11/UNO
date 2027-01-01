import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { UnoCard } from './Card';
import { Card } from '../types';

const DEMO_CARDS: Card[] = [
  { id: 'load_r', color: 'red', value: '7' },
  { id: 'load_b', color: 'blue', value: 'reverse' },
  { id: 'load_g', color: 'green', value: 'draw2' },
  { id: 'load_y', color: 'yellow', value: '0' },
];

const TIPS = [
  'Shuffling 108 cards...',
  'Hiding your +4s...',
  'Polishing the felt tabletop...',
  'Connecting to table...',
];

interface LoadingScreenProps {
  progress: number; // 0 to 100
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress }) => {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 900);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center table-royal overflow-hidden select-none pointer-events-none p-6"
    >
      {/* Felt weave & bokeh */}
      <div className="absolute inset-0 felt-weave pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,244,200,0.14)_0%,transparent_48%,rgba(0,0,0,0.72)_100%)] pointer-events-none" />
      <div className="absolute top-16 left-1/4 w-48 h-48 rounded-full bg-amber-300/15 blur-3xl animate-bokeh pointer-events-none" />
      <div
        className="absolute bottom-20 right-1/4 w-56 h-56 rounded-full bg-sky-400/15 blur-3xl animate-bokeh pointer-events-none"
        style={{ animationDelay: '2s' }}
      />

      {/* Centerpiece: 4 fanned UNO cards dealing & shimmering */}
      <div className="relative flex items-center justify-center h-44 sm:h-52 mb-6 perspective-1000">
        {DEMO_CARDS.map((card, idx) => {
          const offset = idx - 1.5;
          const angle = offset * 14;
          const tx = offset * 28;
          const ty = Math.abs(offset) * 8;
          return (
            <motion.div
              key={card.id}
              initial={{ y: -90, opacity: 0, scale: 0.5, rotateY: 180, rotate: 0 }}
              animate={{
                y: ty,
                x: tx,
                opacity: 1,
                scale: 1,
                rotateY: 0,
                rotate: angle,
              }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 20,
                delay: idx * 0.1,
              }}
              className="absolute"
              style={{ zIndex: idx + 1 }}
            >
              <UnoCard card={card} size="md" playable />
            </motion.div>
          );
        })}
      </div>

      {/* Glowing UNO! emblem */}
      <motion.div
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
        className="px-6 py-2 rounded-2xl bg-gradient-to-br from-[#E62020] via-rose-600 to-[#E5A800] border-2 border-white shadow-[0_0_40px_rgba(251,191,36,0.6)] -rotate-2 mb-6"
      >
        <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#FFD200] drop-shadow-[0_3px_0_rgba(0,0,0,0.85)]">
          UNO!
        </span>
      </motion.div>

      {/* Progress bar */}
      <div className="w-64 sm:w-80 h-3 rounded-full bg-black/45 border border-white/20 overflow-hidden shadow-inner mb-3">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 shadow-[0_0_12px_rgba(251,191,36,0.8)]"
          initial={{ width: '0%' }}
          animate={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        />
      </div>

      {/* Rotating fun tip */}
      <motion.p
        key={tipIndex}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        className="text-xs sm:text-sm font-semibold text-white/80 tracking-wide"
      >
        {TIPS[tipIndex]}
      </motion.p>
    </motion.div>
  );
};
