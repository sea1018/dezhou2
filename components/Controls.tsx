import React, { useState } from 'react';
import { PlayerAction } from '../types';

interface ControlsProps {
  onAction: (action: PlayerAction, amount?: number) => void;
  currentBet: number;
  playerChips: number;
  playerCurrentBet: number;
  disabled: boolean;
  minRaise: number;
}

export const Controls: React.FC<ControlsProps> = ({ 
  onAction, 
  currentBet, 
  playerChips, 
  playerCurrentBet, 
  disabled,
  minRaise
}) => {
  const callAmount = currentBet - playerCurrentBet;
  const [raiseAmount, setRaiseAmount] = useState(minRaise);

  const handleRaiseChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRaiseAmount(Math.min(playerChips, Math.max(minRaise, parseInt(e.target.value) || 0)));
  };

  if (disabled) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900/90 backdrop-blur-md border-t border-gray-700 p-4 pb-8 flex flex-col sm:flex-row items-center justify-center gap-4 z-50">
      
      {/* Information Display */}
      <div className="text-white text-sm font-mono mb-2 sm:mb-0 mr-0 sm:mr-8 text-center sm:text-left">
        <div>需跟注: <span className="text-yellow-400">${callAmount}</span></div>
        <div>你的筹码: <span className="text-green-400">${playerChips}</span></div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 w-full sm:w-auto justify-center">
        <button 
          onClick={() => onAction(PlayerAction.FOLD)}
          className="bg-red-900 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-lg border-b-4 border-red-950 active:border-b-0 active:translate-y-1 transition-all"
        >
          弃牌
        </button>

        <button 
          onClick={() => onAction(callAmount === 0 ? PlayerAction.CHECK : PlayerAction.CALL)}
          className="bg-blue-800 hover:bg-blue-600 text-white font-bold py-3 px-6 rounded-lg border-b-4 border-blue-950 active:border-b-0 active:translate-y-1 transition-all"
        >
          {callAmount === 0 ? '过牌' : `跟注 $${callAmount}`}
        </button>

        <div className="flex flex-col items-center gap-1 bg-gray-800 p-2 rounded-lg">
           <div className="flex items-center gap-2">
              <button 
                onClick={() => onAction(PlayerAction.RAISE, raiseAmount)}
                className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-2 px-4 rounded border-b-4 border-yellow-800 active:border-b-0 active:translate-y-1 transition-all"
              >
                加注
              </button>
              <input 
                type="number" 
                min={minRaise} 
                max={playerChips}
                value={raiseAmount}
                onChange={handleRaiseChange}
                className="w-20 p-2 bg-gray-700 text-white rounded text-center font-mono"
              />
           </div>
           <input 
              type="range" 
              min={minRaise} 
              max={playerChips}
              value={raiseAmount}
              onChange={handleRaiseChange}
              className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-yellow-500"
            />
        </div>
      </div>
    </div>
  );
};