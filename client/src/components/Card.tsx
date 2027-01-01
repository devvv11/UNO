import React, { useMemo, useState } from 'react';
import { motion, MotionStyle } from 'framer-motion';
import { AnyCardColor, Card as CardType, CardColor, CardValue } from '../types';

interface CardProps {
  card?: CardType;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  sevenZeroActive?: boolean;
  chosenColor?: CardColor;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  tiltEnabled?: boolean;
  layoutId?: string;
}

const SOLID_COLORS: Record<AnyCardColor, string> = {
  red: 'bg-[#E52222]',
  blue: 'bg-[#0065B8]',
  green: 'bg-[#239B38]',
  yellow: 'bg-[#FCD116]',
  wild: 'bg-[#000000]',
};

const OVAL_FILL_COLORS: Record<CardColor, string> = {
  red: 'bg-[#E52222]',
  blue: 'bg-[#0065B8]',
  green: 'bg-[#239B38]',
  yellow: 'bg-[#FCD116]',
};

const SIZE_CLASSES = {
  xs: 'w-9 aspect-[2.5/3.5] rounded-md border-2',
  sm: 'w-14 aspect-[2.5/3.5] rounded-xl border-[3px]',
  md: 'w-20 sm:w-24 aspect-[2.5/3.5] rounded-2xl border-[5px]',
  lg: 'w-24 sm:w-28 aspect-[2.5/3.5] rounded-2xl border-[5px]',
};

const CENTER_STROKE_STYLE: React.CSSProperties = {
  WebkitTextStroke: '3px #000000',
  paintOrder: 'stroke fill',
  textShadow: '-3px 3px 0px #000000',
};

const CORNER_STROKE_STYLE: React.CSSProperties = {
  WebkitTextStroke: '2px #000000',
  paintOrder: 'stroke fill',
  textShadow: '-1px 1.5px 0px #000000',
};

function CornerEmblem({
  value,
  size,
}: {
  value: CardValue;
  size: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const textSize = size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-sm sm:text-base';

  if (value === 'wild') {
    const dim = size === 'xs' ? 'w-2.5 h-3.5' : size === 'sm' ? 'w-3 h-4' : 'w-3.5 h-5';
    return (
      <div
        className={`${dim} rounded-[50%] overflow-hidden border-[1.5px] border-white rotate-[22deg] grid grid-cols-2 grid-rows-2 shadow-[0_1px_0_#000]`}
      >
        <div className="bg-[#E52222]" />
        <div className="bg-[#0065B8]" />
        <div className="bg-[#FCD116]" />
        <div className="bg-[#239B38]" />
      </div>
    );
  }

  if (value === 'reverse') {
    const iconDim = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
    return (
      <svg viewBox="0 0 24 24" className={`${iconDim} drop-shadow-[-1px_1px_0_#000]`}>
        <path
          d="M7 7h10l-2.5-2.5L16 3l5 5-5 5-1.5-1.5L17 9H7V7zm10 10H7l2.5 2.5L8 21l-5-5 5-5 1.5 1.5L7 15h10v2z"
          fill="#FFFFFF"
          stroke="#000000"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (value === 'skip') {
    const iconDim = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
    return (
      <svg viewBox="0 0 24 24" className={`${iconDim} drop-shadow-[-1px_1px_0_#000]`}>
        <circle cx="12" cy="12" r="8" fill="none" stroke="#000000" strokeWidth="5" />
        <line x1="6.5" y1="6.5" x2="17.5" y2="17.5" stroke="#000000" strokeWidth="5" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" strokeWidth="2.8" />
        <line x1="6.5" y1="6.5" x2="17.5" y2="17.5" stroke="#FFFFFF" strokeWidth="2.8" />
      </svg>
    );
  }

  const label = value === 'draw2' ? '+2' : value === 'wild4' ? '+4' : value;
  const underline = value === '6' || value === '9';

  return (
    <span
      style={CORNER_STROKE_STYLE}
      className={`font-display font-extrabold text-white leading-none ${textSize} ${
        underline ? 'underline decoration-white decoration-[2px] underline-offset-[2px]' : ''
      }`}
    >
      {label}
    </span>
  );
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

  if (value === 'wild') {
    return null; // Classic Wild card has a clean solid white tilted oval
  }

  if (value === 'wild4') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-105'}`}>
        <div className="relative w-12 h-14 flex items-center justify-center">
          <div className="w-4 h-6 rounded-[2px] bg-[#239B38] border-[1.5px] border-black shadow-[-2px_2px_0_#000] -translate-x-3 translate-y-2.5" />
          <div className="w-4 h-6 rounded-[2px] bg-[#0065B8] border-[1.5px] border-black shadow-[-2px_2px_0_#000] -translate-x-1 -translate-y-0.5" />
          <div className="w-4 h-6 rounded-[2px] bg-[#E52222] border-[1.5px] border-black shadow-[-2px_2px_0_#000] translate-x-1 translate-y-1.5" />
          <div className="w-4 h-6 rounded-[2px] bg-[#FCD116] border-[1.5px] border-black shadow-[-2px_2px_0_#000] translate-x-3 -translate-y-2" />
        </div>
      </div>
    );
  }

  if (value === 'skip') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${isSmall ? 'w-6 h-6' : 'w-11 h-11 sm:w-12 sm:h-12'} drop-shadow-[-2.5px_2.5px_0_#000]`}
      >
        <circle cx="12" cy="12" r="8" fill="none" stroke="#000000" strokeWidth="5.2" />
        <line x1="6.3" y1="6.3" x2="17.7" y2="17.7" stroke="#000000" strokeWidth="5.2" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" strokeWidth="3" />
        <line x1="6.3" y1="6.3" x2="17.7" y2="17.7" stroke="#FFFFFF" strokeWidth="3" />
      </svg>
    );
  }

  if (value === 'reverse') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${isSmall ? 'w-6 h-6' : 'w-11 h-11 sm:w-12 sm:h-12'} -rotate-[32deg] drop-shadow-[-2.5px_2.5px_0_#000]`}
      >
        <path
          d="M6 7h10l-2.5-2.5L15 3l5 5-5 5-1.5-1.5L16 9H6V7zm12 10H8l2.5 2.5L9 21l-5-5 5-5 1.5 1.5L8 15h10v2z"
          fill="#FFFFFF"
          stroke="#000000"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (value === 'draw2') {
    return (
      <div className={`relative flex items-center justify-center ${isSmall ? 'scale-75' : 'scale-105'}`}>
        <div
          className={`w-5 h-7 rounded-[3px] border-2 border-white ring-1 ring-black shadow-[-2px_2px_0_#000] -rotate-12 -translate-x-1.5 translate-y-1.5 ${SOLID_COLORS[color]}`}
        />
        <div
          className={`w-5 h-7 rounded-[3px] border-2 border-white ring-1 ring-black shadow-[-2px_2px_0_#000] rotate-8 translate-x-1.5 -translate-y-1.5 ${SOLID_COLORS[color]}`}
        />
      </div>
    );
  }

  const underline = value === '6' || value === '9';
  return (
    <span
      style={CENTER_STROKE_STYLE}
      className={`font-display font-extrabold leading-none text-white ${
        isSmall ? 'text-2xl' : 'text-[2.65rem] sm:text-[3.2rem]'
      } ${underline ? 'underline decoration-white decoration-[3.5px] underline-offset-[3px]' : ''}`}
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
  chosenColor,
  onClick,
  className = '',
  style,
  tiltEnabled = false,
  layoutId,
}) => {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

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
    setTilt({ rotateX: -y * 18, rotateY: x * 18 });
  };

  const handleMouseLeave = () => {
    if (canTilt) setTilt({ rotateX: 0, rotateY: 0 });
  };

  const sizeClass = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        onClick={onClick}
        style={style}
        className={`relative select-none border-white bg-[#141414] shadow-[0_6px_14px_rgba(0,0,0,0.45)] overflow-hidden ${sizeClass} ${
          onClick ? 'cursor-pointer pointer-events-auto' : ''
        } ${className}`}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-[82%] h-[68%] rounded-[50%] bg-[#E52222] rotate-[24deg] flex items-center justify-center border-[3px] border-white">
            <span
              style={CORNER_STROKE_STYLE}
              className={`font-display font-extrabold tracking-tight text-[#FCD116] -rotate-[14deg] ${
                size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-xs' : 'text-lg sm:text-xl'
              }`}
            >
              UNO
            </span>
          </div>
        </div>
      </div>
    );
  }

  const bgClass = SOLID_COLORS[card.color];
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
      className={`relative select-none touch-manipulation border-white shadow-[0_6px_14px_rgba(0,0,0,0.45)] md:shadow-[0_10px_22px_rgba(0,0,0,0.48)] overflow-hidden ${bgClass} ${sizeClass} ${
        onClick ? 'pointer-events-auto' : ''
      } ${
        playable
          ? 'cursor-pointer ring-2 ring-amber-300 shadow-[0_0_16px_rgba(253,224,71,0.55)] md:shadow-[0_0_22px_rgba(253,224,71,0.6),0_10px_22px_rgba(0,0,0,0.48)]'
          : ''
      } ${dimmed ? 'opacity-50 saturate-75' : 'opacity-100'} ${className}`}
    >
      {/* Top-left corner */}
      <div className="absolute top-1 left-1.5 z-10 flex items-center justify-center">
        <CornerEmblem value={card.value} size={size} />
      </div>

      {/* Classic Angled White Oval: 4-quadrant on unchosen Wild, solid white on +4, or chosenColor on Discard Pile */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {isWild ? (
          <motion.div
            animate={chosenColor ? { scale: [1, 1.06, 1] } : undefined}
            transition={{ duration: 0.45 }}
            className={`w-[82%] h-[72%] rounded-[50%] rotate-[24deg] flex items-center justify-center overflow-hidden transition-colors duration-300 ${
              chosenColor
                ? `${OVAL_FILL_COLORS[chosenColor]} border-[3px] border-white`
                : card.value === 'wild'
                ? 'border-[3px] border-white relative'
                : 'bg-white'
            }`}
          >
            {card.value === 'wild' && !chosenColor && (
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                <div className="bg-[#E52222]" />
                <div className="bg-[#0065B8]" />
                <div className="bg-[#FCD116]" />
                <div className="bg-[#239B38]" />
              </div>
            )}
            <div className="-rotate-[24deg] relative z-10 flex items-center justify-center">
              <CenterSymbol value={card.value} color={card.color} size={size} />
            </div>
          </motion.div>
        ) : (
          <div
            className={`w-[82%] h-[72%] rounded-[50%] ${
              isCompact ? 'border-[2.5px]' : 'border-[3.5px] sm:border-[4px]'
            } border-white rotate-[24deg] flex items-center justify-center`}
          >
            <div className="-rotate-[24deg] flex items-center justify-center">
              <CenterSymbol value={card.value} color={card.color} size={size} />
            </div>
          </div>
        )}
      </div>

      {/* 7-0 Rule Clear Badges (SWAP on 7, SWITCH on 0) */}
      {!isCompact && isSwapCard && (
        <div className="absolute bottom-1 left-1.5 z-10 px-1.5 py-0.5 rounded-full bg-sky-600 border border-white text-[8px] sm:text-[9px] font-display font-bold text-white shadow flex items-center gap-0.5 pointer-events-none">
          <span>⇄</span>
          <span>SWAP</span>
        </div>
      )}
      {!isCompact && isSwitchCard && (
        <div className="absolute bottom-1 left-1.5 z-10 px-1.5 py-0.5 rounded-full bg-violet-600 border border-white text-[8px] sm:text-[9px] font-display font-bold text-white shadow flex items-center gap-0.5 pointer-events-none">
          <span>↻</span>
          <span>SWITCH</span>
        </div>
      )}

      {/* Bottom-right corner (rotated 180 deg) */}
      <div className="absolute bottom-1 right-1.5 z-10 rotate-180 flex items-center justify-center">
        <CornerEmblem value={card.value} size={size} />
      </div>
    </motion.div>
  );
};

export const UnoCard = React.memo(UnoCardComponent);
