import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CardColor } from '../types';

interface ColorPickerProps {
  open: boolean;
  onSelect: (color: CardColor) => void;
  onCancel?: () => void;
}

const SEGMENTS: { color: CardColor; label: string; bg: string; pos: string }[] = [
  { color: 'red', label: 'Red', bg: 'bg-gradient-to-br from-rose-500 to-red-600 hover:brightness-110', pos: 'rounded-tl-full' },
  { color: 'blue', label: 'Blue', bg: 'bg-gradient-to-bl from-sky-400 to-blue-600 hover:brightness-110', pos: 'rounded-tr-full' },
  { color: 'yellow', label: 'Yellow', bg: 'bg-gradient-to-tr from-yellow-300 to-amber-500 hover:brightness-110', pos: 'rounded-bl-full' },
  { color: 'green', label: 'Green', bg: 'bg-gradient-to-tl from-emerald-400 to-green-600 hover:brightness-110', pos: 'rounded-br-full' },
];

export const ColorPicker: React.FC<ColorPickerProps> = ({ open, onSelect, onCancel }) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 md:backdrop-blur-sm p-4"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.7, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-4"
          >
            <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white drop-shadow-lg">
              Choose Wild Color
            </h3>

            <div className="relative w-56 h-56 sm:w-64 sm:h-64 p-2 rounded-full bg-white/15 border-4 border-white/30 shadow-[0_0_50px_rgba(255,255,255,0.2)] grid grid-cols-2 grid-rows-2 gap-2">
              {SEGMENTS.map((seg) => (
                <motion.button
                  key={seg.color}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onSelect(seg.color)}
                  className={`${seg.bg} ${seg.pos} border-2 border-white/80 shadow-xl flex items-center justify-center cursor-pointer transition-all`}
                >
                  <span className="font-display font-bold text-white text-sm sm:text-base drop-shadow">
                    {seg.label}
                  </span>
                </motion.button>
              ))}

              {/* Center hub */}
              <div className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-slate-900 border-4 border-white shadow-xl flex items-center justify-center pointer-events-none">
                <span className="font-display text-xs font-bold text-amber-300">WILD</span>
              </div>
            </div>

            {onCancel && (
              <button
                onClick={onCancel}
                className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-sm text-white/80 transition cursor-pointer"
              >
                Cancel
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
