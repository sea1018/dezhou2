import React from 'react';
import { Player, PlayerAction } from '../types';
import { CardComponent } from './CardComponent';

interface PlayerSeatProps {
  player: Player;
  isActive: boolean;
  isDealer: boolean;
  positionClass: string; // Tailwind class for absolute positioning
  showCards: boolean; // For showdown or if it's the human
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({ player, isActive, isDealer, positionClass, showCards }) => {
  
  const getActionLabel = (action: PlayerAction | null) => {
    switch (action) {
      case PlayerAction.FOLD: return '弃牌';
      case PlayerAction.CHECK: return '过牌';
      case PlayerAction.CALL: return '跟注';
      case PlayerAction.RAISE: return '加注';
      case PlayerAction.ALL_IN: return '全押';
      default: return '';
    }
  };

  const getActionColor = (action: PlayerAction | null) => {
    switch (action) {
      case PlayerAction.FOLD: return 'bg-gray-800 text-gray-400';
      case PlayerAction.CHECK: return 'bg-green-700 text-white';
      case PlayerAction.CALL: return 'bg-blue-600 text-white';
      case PlayerAction.RAISE: return 'bg-yellow-600 text-white';
      case PlayerAction.ALL_IN: return 'bg-red-600 text-white font-bold animate-pulse';
      default: return 'bg-gray-700 text-white';
    }
  };

  return (
    <div className={`absolute flex flex-col items-center justify-center transition-all duration-300 ${positionClass} ${player.isFolded ? 'opacity-50 grayscale' : 'opacity-100'}`}>
      
      {/* Cards */}
      <div className="flex -space-x-4 mb-2 relative z-10">
        {player.hand.map((card, idx) => (
          <div key={idx} className={`transform transition-transform ${isActive ? 'scale-110' : ''}`}>
             <CardComponent card={card} hidden={!showCards} />
          </div>
        ))}
        {player.hand.length === 0 && (
          // Placeholder for empty seat
          <div className="w-12 h-16 opacity-0"></div>
        )}
      </div>

      {/* Avatar & Info */}
      <div className={`
        relative w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center bg-gray-900 shadow-xl
        ${isActive ? 'border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.6)]' : 'border-gray-600'}
      `}>
        <img 
          src={player.avatarUrl} 
          alt={player.name}
          className="w-full h-full rounded-full object-cover opacity-80"
        />
        
        {/* Chips */}
        <div className="absolute -bottom-3 bg-gray-800 px-3 py-1 rounded-full border border-gray-600 text-xs text-yellow-400 font-mono font-bold shadow-lg">
          ${player.chips}
        </div>

        {/* Dealer Button */}
        {isDealer && (
          <div className="absolute -top-1 -right-1 w-6 h-6 bg-white rounded-full flex items-center justify-center border border-gray-400 text-black font-bold text-xs shadow">庄</div>
        )}

        {/* Name */}
        <div className="absolute -top-5 w-32 text-center text-white text-xs font-semibold drop-shadow-md truncate">
          {player.name}
        </div>
      </div>

      {/* Action Pill (Bubbles up) */}
      {player.lastAction && (
        <div className={`absolute top-10 z-20 px-3 py-1 rounded-full text-xs font-bold shadow-lg tracking-wide ${getActionColor(player.lastAction)}`}>
          {getActionLabel(player.lastAction)} 
          {player.lastActionAmount && player.lastActionAmount > 0 ? ` $${player.lastActionAmount}` : ''}
        </div>
      )}

      {/* Current Bet on Table */}
      {player.currentBet > 0 && !player.isFolded && (
         <div className="absolute top-28 z-0 flex items-center justify-center space-x-1">
            <div className="w-4 h-4 bg-yellow-500 rounded-full border border-yellow-700 shadow-sm"></div>
            <span className="text-white text-sm font-mono font-bold drop-shadow-md">${player.currentBet}</span>
         </div>
      )}

    </div>
  );
};