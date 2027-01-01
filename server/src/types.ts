export type CardColor = 'red' | 'yellow' | 'green' | 'blue';
export type AnyCardColor = CardColor | 'wild';

export type CardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface Card {
  id: string;
  color: AnyCardColor;
  value: CardValue;
  rotation?: number; // -18 to +18 deg for organic discard pile
  offsetX?: number;  // subtle scatter X px
  offsetY?: number;  // subtle scatter Y px
}

export type GameMode = 'classic' | 'go_wild' | '2v2';
export type TableTheme = 'royal' | 'teal' | 'emerald' | 'mahogany';

export interface RoomSettings {
  mode: GameMode;
  fast3MinTimer: boolean;
  turnTimerSeconds: 0 | 10 | 15 | 30;
  jumpIn: boolean;
  sevenZero: boolean;
  stacking: boolean;
  drawUntilPlay: boolean;
  discardAll: boolean;
}

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: string;
  avatarColor: string;
  seatIndex: number;
  teamIndex: 0 | 1;
  cardCount: number;
  hasCalledUno: boolean;
  connected: boolean;
  isHost: boolean;
  roundsWon: number;
}

export interface PlayerScore {
  playerId: string;
  name: string;
  avatar: string;
  avatarColor: string;
  teamIndex: 0 | 1;
  handPoints: number;
  cardsRemaining: number;
  roundsWon: number;
  isWinner: boolean;
}

export interface WinnerInfo {
  winnerIds: string[];
  winningTeam?: 0 | 1;
  reason: 'empty_hand' | 'time_up';
  scores: PlayerScore[];
}

export interface ClientGameState {
  roomCode: string;
  phase: 'lobby' | 'playing' | 'post_game';
  settings: RoomSettings;
  players: PlayerPublic[];
  myId: string;
  hand: Card[];
  teammateHand: Card[] | null;
  teammateId: string | null;
  currentTurnPlayerId: string | null;
  direction: 1 | -1;
  activeColor: CardColor;
  discardPile: Card[];
  drawPileCount: number;
  pendingDrawStack: number;
  pendingDrawType: 'draw2' | 'wild4' | null;
  pendingChallenge: {
    challengerId: string;
    offenderId: string;
    drawCount: number;
  } | null;
  pendingDrawnPlay: Card | null;
  pendingSwapChoice: boolean;
  unoVulnerablePlayerId: string | null;
  countdownEndsAt: number | null;
  shuffleEndsAt: number | null;
  dealingEndsAt: number | null;
  turnExpiresAt: number | null;
  matchExpiresAt: number | null;
  winner: WinnerInfo | null;
}

export type GameEffectEvent =
  | { type: 'deal'; playerCount: number }
  | { type: 'card_played'; playerId: string; card: Card; count?: number; jumpIn?: boolean }
  | { type: 'card_drawn'; playerId: string; count: number }
  | { type: 'skip'; targetPlayerId: string; byPlayerId: string }
  | { type: 'reverse'; direction: 1 | -1; byPlayerId: string; actedAsSkip?: boolean }
  | { type: 'draw_penalty'; targetPlayerId: string; amount: number; byPlayerId?: string }
  | { type: 'uno_called'; playerId: string }
  | { type: 'uno_caught'; targetPlayerId: string; byPlayerId: string }
  | { type: 'challenge_result'; challengerId: string; offenderId: string; wasIllegal: boolean; penaltyAmount: number }
  | { type: 'deck_reshuffled' }
  | { type: 'swap_hands'; playerAId: string; playerBId: string }
  | { type: 'rotate_hands'; direction: 1 | -1 }
  | { type: 'game_over'; winner: WinnerInfo };

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  avatarColor: string;
  message: string;
  timestamp: number;
}

export interface ReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  content: string;
  timestamp: number;
}
