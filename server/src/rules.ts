import { Card, CardColor, RoomSettings } from './types.js';

export function isCardPlayable(
  card: Card,
  topCard: Card,
  activeColor: CardColor,
  pendingDrawStack: number,
  pendingDrawType: 'draw2' | 'wild4' | null,
  _settings: RoomSettings
): boolean {
  if (pendingDrawStack > 0) {
    if (pendingDrawType === 'draw2' && (card.value === 'draw2' || card.value === 'wild4')) {
      return true;
    }
    if (pendingDrawType === 'wild4' && card.value === 'wild4') {
      return true;
    }
    return false;
  }

  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function isJumpInMatch(card: Card, topCard: Card): boolean {
  return card.color === topCard.color && card.value === topCard.value;
}

export function hasMatchingColor(hand: Card[], activeColor: CardColor): boolean {
  return hand.some((c) => c.color === activeColor);
}

export function getCardPoints(card: Card): number {
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number.parseInt(card.value, 10) || 0;
}

export function calculateHandPoints(hand: Card[]): number {
  return hand.reduce((sum, c) => sum + getCardPoints(c), 0);
}
