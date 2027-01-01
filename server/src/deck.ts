import { Card, CardColor, CardValue } from './types.js';

const COLORS: CardColor[] = ['red', 'yellow', 'green', 'blue'];
const NON_ZERO_NUMBERS: CardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const ACTIONS: CardValue[] = ['skip', 'reverse', 'draw2'];

let cardSeq = 0;
function nextId(prefix: string): string {
  cardSeq += 1;
  return `${prefix}_${cardSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Generates the official 108-card UNO deck:
 * - Each of 4 colors: one 0, two each of 1-9, two Skip, two Reverse, two Draw Two (+2) => 25 * 4 = 100
 * - 4 Wild, 4 Wild Draw Four (+4) => 8
 * Total = 108 cards
 */
export function createOfficialDeck(): Card[] {
  const deck: Card[] = [];

  for (const color of COLORS) {
    deck.push({ id: nextId(color), color, value: '0' });

    for (const num of NON_ZERO_NUMBERS) {
      deck.push({ id: nextId(color), color, value: num });
      deck.push({ id: nextId(color), color, value: num });
    }

    for (const action of ACTIONS) {
      deck.push({ id: nextId(color), color, value: action });
      deck.push({ id: nextId(color), color, value: action });
    }
  }

  for (let i = 0; i < 4; i++) {
    deck.push({ id: nextId('wild'), color: 'wild', value: 'wild' });
    deck.push({ id: nextId('wild4'), color: 'wild', value: 'wild4' });
  }

  return shuffleDeck(deck);
}

/**
 * In-place Fisher-Yates shuffle returning a new array copy.
 */
export function shuffleDeck(cards: Card[]): Card[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function randomDiscardRotation(): number {
  return Math.round((Math.random() * 36 - 18) * 10) / 10; // -18 to +18 deg
}

export function randomDiscardOffset(): { offsetX: number; offsetY: number } {
  return {
    offsetX: Math.round((Math.random() * 18 - 9) * 10) / 10,
    offsetY: Math.round((Math.random() * 14 - 7) * 10) / 10,
  };
}
