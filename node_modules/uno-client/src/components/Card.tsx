import React, { useState } from 'react';
import { motion, MotionStyle } from 'framer-motion';
import { AnyCardColor, Card as CardType, CardValue } from '../types';

interface CardProps {
  card?: CardType;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  tiltEnabled?: boolean;
}

const COLOR_GRADIENTS: Record<AnyCardColor, string> = {
  red: 'bg-gradient-to-br from-rose-500 via-red-600 to-red-700',
  blue: 'bg-gradient-to-br from-sky-400 via-blue-600 to-blue-800',
  green: 'bg-gradient-to-br from-emerald-400 via-green-600 to-green-800',
  yellow: 'bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-500',
  wild: 'bg-gradient-to-br from-slate-800 via-zinc-900 to-black',
};

const COLOR_TEXT: Record<AnyCardColor, string> = {
  red: 'text-red-600',
  blue: 'text-blue-600',
  green: 'text-green-600',
  yellow: 'text-amber-500',
  wild: 'text-slate-900',
};

const SIZE_CLASSES = {
  xs: 'w-9 h-13 rounded-md border-2',
  sm: 'w-14 h-20 rounded-xl border-[3px]',
  md: 'w-20 h-28 sm:w-24 sm:h-36 rounded-2xl border-[4px]',
  lg: 'w-24 h-36 sm:w-28 sm:h-42 rounded-2xl border-[5px]',
};

function getCornerLabel(value: CardValue): string {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

function CenterSymbol({ value, color, size }: { value: CardValue; color: AnyCardColor; size: 'xs' | 'sm' | 'md' | 'lg' }) {
  const isSmall = size === 'xs' || size === 'sm';
  const textColor = COLOR_TEXT[color];

  if (value === 'wild') {
    return (
      <div className={`relative ${isSmall ? 'w-7 h-10' : 'w-12 h-16 sm:w-14 sm:h-20'} rounded-[50%] overflow-hidden border-2 border-white shadow-inner grid grid-cols-2 grid-rows-2 rotate-[18deg]`}>
        <div className="bg-red-500" />
        <div className="bg-blue-500" />
        <div className="bg-amber-400" />
        <div className="bg-emerald-500" />
      </div>
    );
  }

  if (value === 'wild4') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-100'}`}>
        <div className="grid grid-cols-2 gap-0.5 rotate-[10deg]">
          <div className="w-3.5 h-5 rounded-sm bg-red-500 border border-white shadow" />
          <div className="w-3.5 h-5 rounded-sm bg-blue-500 border border-white shadow -mt-1.5" />
          <div className="w-3.5 h-5 rounded-sm bg-amber-400 border border-white shadow -mt-1" />
          <div className="w-3.5 h-5 rounded-sm bg-emerald-500 border border-white shadow -mt-2" />
        </div>
      </div>
    );
  }

  if (value === 'skip') {
    return (
      <svg viewBox="0 0 24 24" className={`${isSmall ? 'w-6 h-6' : 'w-10 h-10 sm:w-12 sm:h-12'} ${textColor} drop-shadow-sm`} fill="none" stroke="currentColor" strokeWidth="3">
        <circle cx="12" cy="12" r="8" />
        <line x1="6.3" y1="6.3" x2="17.7" y2="17.7" />
      </svg>
    );
  }

  if (value === 'reverse') {
    return (
      <svg viewBox="0 0 24 24" className={`${isSmall ? 'w-6 h-6' : 'w-10 h-10 sm:w-12 sm:h-12'} ${textColor} drop-shadow-sm`} fill="currentColor">
        <path d="M7 7h10l-3-3 1.4-1.4L20.8 8l-5.4 5.4L14 12l3-3H7V7zm10 10H7l3 3-1.4 1.4L3.2 16l5.4-5.4L10 12l-3 3h10v2z" />
      </svg>
    );
  }

  if (value === 'draw2') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-100'}`}>
        <div
          className={`w-5 h-7 rounded border-2 border-white shadow-md -rotate-12 -translate-x-1.5 translate-y-1 ${COLOR_GRADIENTS[color]}`}
        />
        <div
          className={`w-5 h-7 rounded border-2 border-white shadow-md rotate-6 translate-x-1.5 -translate-y-1 ${COLOR_GRADIENTS[color]}`}
        />
      </div>
    );
  }

  const underline = value === '6' || value === '9';
  return (
    <span
      className={`font-display font-bold leading-none ${textColor} drop-shadow-[0_2px_0_rgba(0,0,0,0.12)] ${
        isSmall ? 'text-xl' : 'text-4xl sm:text-5xl'
      } ${underline ? 'underline decoration-2 underline-offset-2' : ''}`}
    >
      {value}
    </span>
  );
}

export const UnoCard: React.FC<CardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  dimmed = false,
  selected = false,
  onClick,
  className = '',
  style,
  tiltEnabled = false,
}) => {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tiltEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rotateX: -y * 18, rotateY: x * 18 });
  };

  const handleMouseLeave = () => {
    if (tiltEnabled) setTilt({ rotateX: 0, rotateY: 0 });
  };

  const sizeClass = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        onClick={onClick}
        style={style}
        className={`relative select-none border-white shadow-xl overflow-hidden card-back-pattern ${sizeClass} ${
          onClick ? 'cursor-pointer' : ''
        } ${className}`}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-[78%] h-[68%] rounded-[50%] bg-gradient-to-br from-red-500 to-red-700 -rotate-[24deg] flex items-center justify-center shadow-inner border border-red-400/50">
            <span
              className={`font-display font-bold tracking-tight text-amber-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] rotate-[12deg] ${
                size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-lg sm:text-xl'
              }`}
            >
              UNO
            </span>
          </div>
        </div>
        <div className="absolute inset-0 card-gloss pointer-events-none" />
      </div>
    );
  }

  const corner = getCornerLabel(card.value);
  const bgClass = COLOR_GRADIENTS[card.color];

  return (
    <motion.div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: tilt.rotateX,
        rotateY: tilt.rotateY,
        y: selected ? -18 : 0,
      }}
      whileHover={playable ? { y: -20, scale: 1.06 } : undefined}
      whileTap={playable ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      style={{ transformStyle: 'preserve-3d', ...(style as MotionStyle) }}
      className={`relative select-none border-white shadow-[0_10px_24px_rgba(0,0,0,0.45)] overflow-hidden ${bgClass} ${sizeClass} ${
        playable ? 'cursor-pointer ring-2 ring-white/80 hover:ring-amber-300' : ''
      } ${dimmed ? 'brightness-75 saturate-75' : ''} ${className}`}
    >
      {/* Top-left corner */}
      <span
        className={`absolute top-1 left-1.5 font-display font-bold text-white leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${
          size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'
        }`}
      >
        {corner}
      </span>

      {/* Angled white oval */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[78%] h-[68%] rounded-[50%] bg-white/95 -rotate-[24deg] shadow-inner flex items-center justify-center">
          <div className="rotate-[24deg] flex items-center justify-center">
            <CenterSymbol value={card.value} color={card.color} size={size} />
          </div>
        </div>
      </div>

      {/* Bottom-right corner */}
      <span
        className={`absolute bottom-1 right-1.5 font-display font-bold text-white leading-none rotate-180 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${
          size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'
        }`}
      >
        {corner}
      </span>

      {/* Glossy sheen */}
      <div className="absolute inset-0 card-gloss pointer-events-none" />
    </motion.div>
  );
};
