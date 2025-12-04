export enum Suit {
  HEARTS = 'H',
  DIAMONDS = 'D',
  CLUBS = 'C',
  SPADES = 'S'
}

export enum Rank {
  TWO = '2', THREE = '3', FOUR = '4', FIVE = '5', SIX = '6', SEVEN = '7',
  EIGHT = '8', NINE = '9', TEN = 'T', JACK = 'J', QUEEN = 'Q', KING = 'K', ACE = 'A'
}

export interface Card {
  suit: Suit;
  rank: Rank;
  id: string; // Unique identifier for React keys
}

export enum PlayerAction {
  FOLD = 'FOLD',
  CHECK = 'CHECK',
  CALL = 'CALL',
  RAISE = 'RAISE',
  ALL_IN = 'ALL_IN',
  WAITING = 'WAITING'
}

export interface Player {
  id: number;
  name: string;
  isHuman: boolean;
  chips: number;
  hand: Card[];
  currentBet: number;
  isFolded: boolean;
  isAllIn: boolean;
  lastAction: PlayerAction | null;
  lastActionAmount?: number;
  isActive: boolean; // For turn management
  avatarUrl: string;
}

export enum GamePhase {
  IDLE = 'IDLE',
  PRE_FLOP = 'PRE_FLOP',
  FLOP = 'FLOP',
  TURN = 'TURN',
  RIVER = 'RIVER',
  SHOWDOWN = 'SHOWDOWN'
}

export interface HandEvaluation {
  score: number; // Numeric score for comparison
  rankName: string; // "Royal Flush", "Pair", etc.
  description: string;
}

export interface PotState {
  total: number;
  currentRoundBets: number;
}