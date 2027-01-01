import React, { useMemo, useState } from 'react';
import { motion, MotionStyle } from 'framer-motion';
import { AnyCardColor, Card as CardType, CardValue } from '../types';

interface CardProps {
  card?: CardType;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  sevenZeroActive?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  tiltEnabled?: boolean;
  layoutId?: string;
}

const COLOR_GRADIENTS: Record<AnyCardColor, string> = {
  red: 'bg-[linear-gradient(155deg,#E62020_0%,#C81414_55%,#B80F0F_100%)]',
  blue: 'bg-[linear-gradient(155deg,#0066CC_0%,#0052A8_55%,#004099_100%)]',
  green: 'bg-[linear-gradient(155deg,#1E9E3E_0%,#168231_55%,#0F6B26_100%)]',
  yellow: 'bg-[linear-gradient(155deg,#FFD200_0%,#F2BE00_55%,#E5A800_100%)]',
  wild: 'bg-[linear-gradient(155deg,#1C1C24_0%,#111118_55%,#0A0A0F_100%)]',
};

const COLOR_TEXT: Record<AnyCardColor, string> = {
  red: 'text-[#D81515]',
  blue: 'text-[#0057B8]',
  green: 'text-[#158432]',
  yellow: 'text-[#E09F00]',
  wild: 'text-slate-900',
};

const SIZE_CLASSES = {
  xs: 'w-9 aspect-[2.5/3.5] rounded-md border-2',
  sm: 'w-14 aspect-[2.5/3.5] rounded-xl border-[3px]',
  md: 'w-20 sm:w-24 aspect-[2.5/3.5] rounded-2xl border-[5px]',
  lg: 'w-24 sm:w-28 aspect-[2.5/3.5] rounded-2xl border-[5px]',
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

function CenterSymbol({
  value,
  color,
  size,
}: {
  value: CardValue;
  color: AnyCardColor;
  size: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const isSmall = size === 'xs' || size === 'sm';
  const textColor = COLOR_TEXT[color];

  if (value === 'wild') {
    return (
      <div
        className={`relative ${
          isSmall ? 'w-7 h-10' : 'w-12 h-16 sm:w-14 sm:h-20'
        } rounded-[50%] overflow-hidden border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.5)] grid grid-cols-2 grid-rows-2 rotate-[18deg]`}
      >
        <div className="bg-[#E62020]" />
        <div className="bg-[#0066CC]" />
        <div className="bg-[#FFD200]" />
        <div className="bg-[#1E9E3E]" />
      </div>
    );
  }

  if (value === 'wild4') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-110'}`}>
        <div className="relative w-11 h-12 flex items-center justify-center">
          <div className="w-4 h-6 rounded-[3px] bg-[#E62020] border border-white shadow-md -rotate-12 -translate-x-2.5 translate-y-1" />
          <div className="w-4 h-6 rounded-[3px] bg-[#0066CC] border border-white shadow-md -rotate-3 -translate-x-0.5 -translate-y-1" />
          <div className="w-4 h-6 rounded-[3px] bg-[#FFD200] border border-white shadow-md rotate-6 translate-x-1.5 translate-y-0.5" />
          <div className="w-4 h-6 rounded-[3px] bg-[#1E9E3E] border border-white shadow-md rotate-15 translate-x-3 -translate-y-1" />
        </div>
      </div>
    );
  }

  if (value === 'skip') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${isSmall ? 'w-6 h-6' : 'w-10 h-10 sm:w-12 sm:h-12'} ${textColor} drop-shadow-[0_2px_0_rgba(0,0,0,0.28)]`}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
      >
        <circle cx="12" cy="12" r="8" />
        <line x1="6.3" y1="6.3" x2="17.7" y2="17.7" />
      </svg>
    );
  }

  if (value === 'reverse') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${isSmall ? 'w-6 h-6' : 'w-10 h-10 sm:w-12 sm:h-12'} ${textColor} drop-shadow-[0_2px_0_rgba(0,0,0,0.28)]`}
        fill="currentColor"
      >
        <path d="M7 7h10l-3-3 1.4-1.4L20.8 8l-5.4 5.4L14 12l3-3H7V7zm10 10H7l3 3-1.4 1.4L3.2 16l5.4-5.4L10 12l-3 3h10v2z" />
      </svg>
    );
  }

  if (value === 'draw2') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-110'}`}>
        <div
          className={`w-5 h-7 rounded-[4px] border-2 border-white shadow-md -rotate-12 -translate-x-1.5 translate-y-1 ${COLOR_GRADIENTS[color]}`}
        />
        <div
          className={`w-5 h-7 rounded-[4px] border-2 border-white shadow-md rotate-8 translate-x-1.5 -translate-y-1 ${COLOR_GRADIENTS[color]}`}
        />
      </div>
    );
  }

  const underline = value === '6' || value === '9';
  return (
    <span
      className={`font-display font-bold leading-none -rotate-[6deg] ${textColor} drop-shadow-[0_2.5px_0_rgba(0,0,0,0.28)] ${
        isSmall ? 'text-xl' : 'text-4xl sm:text-5xl'
      } ${underline ? 'underline decoration-[3.5px] underline-offset-2' : ''}`}
    >
      {value}
    </span>
  );
}

const UnoCardComponent: React.FC<CardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  dimmed = false,
  selected = false,
  sevenZeroActive = false,
  onClick,
  className = '',
  style,
  tiltEnabled = false,
  layoutId,
}) => {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const [hovered, setHovered] = useState(false);

  const isTouchDevice = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches,
    []
  );
  const canTilt = tiltEnabled && !isTouchDevice;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rotateX: -y * 20, rotateY: x * 20 });
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (canTilt) setTilt({ rotateX: 0, rotateY: 0 });
  };

  const sizeClass = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        onClick={onClick}
        style={style}
        className={`relative select-none border-white shadow-[0_8px_20px_rgba(0,0,0,0.55),0_2px_4px_rgba(0,0,0,0.35)] overflow-hidden card-back-pattern ${sizeClass} ${
          onClick ? 'cursor-pointer' : ''
        } ${className}`}
      >
        <div className="absolute inset-0 card-linen pointer-events-none" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-[78%] h-[66%] rounded-[50%] bg-gradient-to-br from-[#E62020] to-[#990D0D] -rotate-[24deg] flex items-center justify-center shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)] border border-red-300/40">
            <span
              className={`font-display font-bold tracking-tight text-[#FFD200] drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] rotate-[12deg] ${
                size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-lg sm:text-xl'
              }`}
            >
              UNO
            </span>
          </div>
        </div>
        <div className="absolute inset-0 card-gloss pointer-events-none" />
        <div className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/25 pointer-events-none" />
      </div>
    );
  }

  const corner = getCornerLabel(card.value);
  const bgClass = COLOR_GRADIENTS[card.color];
  const isWild = card.color === 'wild';
  const isSwapCard = sevenZeroActive && card.value === '7';
  const isSwitchCard = sevenZeroActive && card.value === '0';
  const isCompact = size === 'xs' || size === 'sm';

  const restY = selected ? -22 : playable ? -16 : dimmed ? 6 : 0;

  return (
    <motion.div
      layout={Boolean(layoutId)}
      layoutId={layoutId}
      title={
        isSwapCard
          ? 'Swap hands with a player'
          : isSwitchCard
          ? 'Rotate all hands'
          : undefined
      }
      onClick={onClick}
      onMouseEnter={() => !isTouchDevice && setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: tilt.rotateX,
        rotateY: tilt.rotateY,
        y: restY,
      }}
      whileHover={playable && !isTouchDevice ? { y: -28, scale: 1.07 } : undefined}
      whileTap={playable ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      style={{
        transformStyle: canTilt ? 'preserve-3d' : undefined,
        willChange: playable ? 'transform' : undefined,
        ...(style as MotionStyle),
      }}
      className={`relative select-none touch-manipulation border-white shadow-[0_6px_14px_rgba(0,0,0,0.45)] md:shadow-[0_12px_26px_rgba(0,0,0,0.52),0_3px_6px_rgba(0,0,0,0.3)] overflow-hidden ${bgClass} ${sizeClass} ${
        onClick ? 'pointer-events-auto' : ''
      } ${
        playable
          ? 'cursor-pointer ring-2 ring-amber-300 shadow-[0_0_16px_rgba(253,224,71,0.55)] md:shadow-[0_0_22px_rgba(253,224,71,0.55),0_12px_26px_rgba(0,0,0,0.5)]'
          : ''
      } ${dimmed ? 'opacity-50 saturate-75' : 'opacity-100'} ${className}`}
    >
      {/* Subtle linen texture */}
      <div className="absolute inset-0 card-linen pointer-events-none" />

      {/* Top-left corner */}
      <span
        className={`absolute top-1 left-1.5 font-display font-bold text-white leading-none drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.75)] ${
          size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'
        }`}
      >
        {corner}
      </span>

      {/* Angled white oval (with 4-color gradient rim for Wild cards) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {isWild ? (
          <div className="w-[82%] h-[70%] rounded-[50%] p-[3px] -rotate-[24deg] bg-[conic-gradient(from_45deg,#E62020,#0066CC,#1E9E3E,#FFD200,#E62020)] shadow-lg flex items-center justify-center">
            <div className="w-full h-full rounded-[50%] bg-white/95 shadow-inner flex items-center justify-center">
              <div className="rotate-[24deg] flex items-center justify-center">
                <CenterSymbol value={card.value} color={card.color} size={size} />
              </div>
            </div>
          </div>
        ) : (
          <div className="w-[80%] h-[68%] rounded-[50%] bg-white/95 -rotate-[24deg] shadow-[inset_0_2px_6px_rgba(0,0,0,0.18)] flex items-center justify-center">
            <div className="rotate-[24deg] flex items-center justify-center">
              <CenterSymbol value={card.value} color={card.color} size={size} />
            </div>
          </div>
        )}
      </div>

      {/* 7-0 Rule Clear Badges (SWAP on 7, SWITCH on 0) */}
      {!isCompact && isSwapCard && (
        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-sky-600/95 border border-white/80 text-[8px] sm:text-[9px] font-display font-bold text-white shadow-[0_0_10px_rgba(56,189,248,0.8)] flex items-center gap-0.5 pointer-events-none">
          <span>⇄</span>
          <span>SWAP</span>
        </div>
      )}
      {!isCompact && isSwitchCard && (
        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-violet-600/95 border border-white/80 text-[8px] sm:text-[9px] font-display font-bold text-white shadow-[0_0_10px_rgba(167,139,250,0.8)] flex items-center gap-0.5 pointer-events-none">
          <span>↻</span>
          <span>SWITCH</span>
        </div>
      )}

      {/* Bottom-right corner (rotated 180 deg) */}
      <span
        className={`absolute bottom-1 right-1.5 font-display font-bold text-white leading-none rotate-180 drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.75)] ${
          size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'
        }`}
      >
        {corner}
      </span>

      {/* Traveling glossy shimmer on hover */}
      {hovered && playable && (
        <motion.div
          initial={{ x: '-120%' }}
          animate={{ x: '160%' }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-[-20deg] pointer-events-none"
        />
      )}

      {/* Diagonal glossy sheen & inner highlight rim */}
      <div className="absolute inset-0 card-gloss pointer-events-none" />
      <div className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/30 pointer-events-none" />
    </motion.div>
  );
};

export const UnoCard = React.memo(UnoCardComponent);
