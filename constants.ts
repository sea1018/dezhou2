import { Rank, Suit } from './types';

export const INITIAL_CHIPS = 1000;
export const BIG_BLIND = 20;
export const SMALL_BLIND = 10;
export const ANIMATION_DELAY = 800; // ms between bot actions

export const SUIT_SYMBOLS: Record<Suit, string> = {
  [Suit.HEARTS]: '♥',
  [Suit.DIAMONDS]: '♦',
  [Suit.CLUBS]: '♣',
  [Suit.SPADES]: '♠',
};

export const SUIT_COLORS: Record<Suit, string> = {
  [Suit.HEARTS]: 'text-red-600',
  [Suit.DIAMONDS]: 'text-red-600',
  [Suit.CLUBS]: 'text-slate-900',
  [Suit.SPADES]: 'text-slate-900',
};

export const RANK_VALUES: Record<Rank, number> = {
  [Rank.TWO]: 2, [Rank.THREE]: 3, [Rank.FOUR]: 4, [Rank.FIVE]: 5,
  [Rank.SIX]: 6, [Rank.SEVEN]: 7, [Rank.EIGHT]: 8, [Rank.NINE]: 9,
  [Rank.TEN]: 10, [Rank.JACK]: 11, [Rank.QUEEN]: 12, [Rank.KING]: 13, [Rank.ACE]: 14
};

export const BOT_NAMES = ["Gemini", "Claude", "GPT", "Llama", "Mistral"];
