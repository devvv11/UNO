import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export interface ActiveBanner {
  id: string;
  kind: 'uno' | 'catch' | 'skip' | 'reverse' | 'penalty' | 'challenge' | 'reshuffle' | 'swap' | 'rotate';
  title: string;
  subtitle?: string;
  color?: string;
}

interface EffectsProps {
  banner: ActiveBanner | null;
  shockwaveKey: number;
  reverseSweepKey?: number;
  vortexKey?: number;
  swapTrailKey?: number;
  penaltyBurst?: { key: number; amount: number } | null;
  confettiActive: boolean;
}

export const ConfettiCanvas: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const isMobile = window.innerWidth < 768;
    const count = isMobile ? 52 : 150;
    const colors = ['#E62020', '#0066CC', '#1E9E3E', '#FFD200', '#a855f7', '#ffffff'];
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 6.5,
      vy: 3 + Math.random() * 5,
      size: 6 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.22,
    }));

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.vy += 0.06;
        if (p.y > canvas.height + 30) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
          p.vy = 3 + Math.random() * 4;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="fixed inset-0 z-40 pointer-events-none" />;
};

export const EffectsOverlay: React.FC<EffectsProps> = React.memo(({
  banner,
  shockwaveKey,
  reverseSweepKey = 0,
  vortexKey = 0,
  swapTrailKey = 0,
  penaltyBurst = null,
  confettiActive,
}) => {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      <ConfettiCanvas active={confettiActive} />

      {/* Radial shockwave ring on +2 / +4 / UNO */}
      <AnimatePresence>
        {shockwaveKey > 0 && (
          <motion.div
            key={`shock_${shockwaveKey}`}
            initial={{ scale: 0.2, opacity: 0.9 }}
            animate={{ scale: 2.8, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="fixed inset-0 m-auto w-48 h-48 rounded-full border-4 border-amber-300/85 shadow-[0_0_45px_rgba(251,191,36,0.7)] pointer-events-none z-30"
          />
        )}
      </AnimatePresence>

      {/* Reverse neon double-arrow ring sweep */}
      <AnimatePresence>
        {reverseSweepKey > 0 && (
          <motion.div
            key={`rev_${reverseSweepKey}`}
            initial={{ scale: 0.5, rotate: 0, opacity: 0.95 }}
            animate={{ scale: 1.9, rotate: 360, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="fixed inset-0 m-auto w-72 h-72 rounded-full border-[5px] border-dashed border-purple-400 shadow-[0_0_50px_rgba(168,85,247,0.75)] pointer-events-none z-30 flex items-center justify-center"
          >
            <span className="font-display text-5xl text-purple-200 drop-shadow-lg">⇄</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 0 Switch circular vortex sweep */}
      <AnimatePresence>
        {vortexKey > 0 && (
          <motion.div
            key={`vor_${vortexKey}`}
            initial={{ scale: 0.35, rotate: -180, opacity: 0.9 }}
            animate={{ scale: 2.2, rotate: 180, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            className="fixed inset-0 m-auto w-64 h-64 rounded-full border-4 border-violet-300 shadow-[0_0_55px_rgba(139,92,246,0.85)] pointer-events-none z-30 flex items-center justify-center"
          >
            <span className="font-display text-5xl text-violet-200">↻</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7 Swap crossing glowing trails */}
      <AnimatePresence>
        {swapTrailKey > 0 && (
          <motion.div
            key={`swap_${swapTrailKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 0.8 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-30"
          >
            <motion.div
              initial={{ x: -160, y: -60, scale: 0.6 }}
              animate={{ x: 160, y: 60, scale: 1.2 }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
              className="w-16 h-24 rounded-xl bg-sky-400/50 border-2 border-white shadow-[0_0_30px_rgba(56,189,248,0.9)]"
            />
            <motion.div
              initial={{ x: 160, y: 60, scale: 0.6 }}
              animate={{ x: -160, y: -60, scale: 1.2 }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
              className="w-16 h-24 rounded-xl bg-cyan-300/50 border-2 border-white shadow-[0_0_30px_rgba(34,211,238,0.9)]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Staggered card projectiles + popping +N counter on penalty */}
      <AnimatePresence>
        {penaltyBurst && (
          <motion.div
            key={`pen_${penaltyBurst.key}`}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.95, delay: 0.25 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-30"
          >
            <motion.div
              initial={{ scale: 0.4, y: 10, opacity: 0 }}
              animate={{ scale: 1.25, y: -55, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-amber-500 border-2 border-white text-white font-display font-extrabold text-xl shadow-[0_0_24px_rgba(239,68,68,0.9)]"
            >
              +{penaltyBurst.amount}
            </motion.div>
            {Array.from({ length: Math.min(isMobile ? 3 : 6, penaltyBurst.amount) }).map((_, i) => (
              <motion.div
                key={i}
                initial={{ x: 0, y: 0, scale: 0.7, rotate: 0 }}
                animate={{
                  x: (i - 1.5) * 32,
                  y: -135 - (i % 2) * 26,
                  scale: 0.9,
                  rotate: (i - 1.5) * 15,
                }}
                transition={{ duration: 0.45, delay: i * 0.06, ease: 'easeOut' }}
                className="absolute w-10 h-14 rounded-lg bg-[#141414] border-2 border-white shadow-xl"
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center cinematic action banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            initial={{ scale: 0.4, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 1.2, opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-40 px-4"
          >
            <div
              className={`px-7 py-4 rounded-3xl border-2 border-white/60 shadow-[0_14px_45px_rgba(0,0,0,0.65)] md:backdrop-blur-md text-center ${
                banner.color || 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500'
              }`}
            >
              <div className="font-display text-3xl sm:text-4xl font-bold text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.4)] tracking-wide">
                {banner.title}
              </div>
              {banner.subtitle && (
                <div className="text-sm sm:text-base font-semibold text-white/95 mt-0.5">
                  {banner.subtitle}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
