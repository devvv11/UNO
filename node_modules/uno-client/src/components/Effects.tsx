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

    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#ffffff'];
    const particles = Array.from({ length: 140 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 6,
      vy: 3 + Math.random() * 5,
      size: 6 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.2,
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

export const EffectsOverlay: React.FC<EffectsProps> = ({ banner, shockwaveKey, confettiActive }) => {
  return (
    <>
      <ConfettiCanvas active={confettiActive} />

      {/* Radial shockwave ring on +2 / +4 / UNO */}
      <AnimatePresence>
        {shockwaveKey > 0 && (
          <motion.div
            key={`shock_${shockwaveKey}`}
            initial={{ scale: 0.2, opacity: 0.85 }}
            animate={{ scale: 2.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="fixed inset-0 m-auto w-48 h-48 rounded-full border-4 border-amber-300/80 shadow-[0_0_40px_rgba(251,191,36,0.6)] pointer-events-none z-30"
          />
        )}
      </AnimatePresence>

      {/* Center cinematic action banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            initial={{ scale: 0.4, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 1.25, opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-40 px-4"
          >
            <div
              className={`px-7 py-4 rounded-3xl border-2 border-white/60 shadow-[0_14px_45px_rgba(0,0,0,0.65)] backdrop-blur-md text-center ${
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
    </>
  );
};
