import React from 'react';
import { Card, Suit } from '../types';
import { SUIT_COLORS, SUIT_SYMBOLS } from '../constants';

interface CardProps {
  card?: Card; // If undefined, it's face down
  hidden?: boolean;
  className?: string;
  large?: boolean;
}

export const CardComponent: React.FC<CardProps> = ({ card, hidden, className = "", large = false }) => {
  if (hidden || !card) {
    // Face Down Card
    return (
      <div className={`
        ${large ? 'w-16 h-24 sm:w-20 sm:h-28' : 'w-10 h-14 sm:w-12 sm:h-16'}
        bg-blue-800 rounded-lg border-2 border-white shadow-md flex items-center justify-center
        bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')]
        ${className}
      `}>
        <div className="w-full h-full border-2 border-blue-600 rounded opacity-50 m-1"></div>
      </div>
    );
  }

  // Face Up Card
  return (
    <div className={`
      ${large ? 'w-16 h-24 sm:w-20 sm:h-28 text-2xl' : 'w-10 h-14 sm:w-12 sm:h-16 text-lg'}
      bg-white rounded-lg border border-gray-300 shadow-md flex flex-col items-center justify-between p-1
      font-bold ${SUIT_COLORS[card.suit]}
      ${className}
    `}>
      <div className="self-start leading-none">{card.rank}</div>
      <div className={`self-center ${large ? 'text-4xl' : 'text-xl'}`}>{SUIT_SYMBOLS[card.suit]}</div>
      <div className="self-end leading-none rotate-180">{card.rank}</div>
    </div>
  );
};
