import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Player, Card, GamePhase, PlayerAction, PotState } from './types';
import { INITIAL_CHIPS, SMALL_BLIND, BIG_BLIND, BOT_NAMES, ANIMATION_DELAY } from './constants';
import { createDeck, shuffleDeck, evaluateHand } from './services/pokerLogic';
import { getBotDecision } from './services/geminiService';
import { PlayerSeat } from './components/PlayerSeat';
import { CardComponent } from './components/CardComponent';
import { Controls } from './components/Controls';

// Setup Initial Players
const setupPlayers = (): Player[] => {
  const players: Player[] = [];
  // Human Player (Index 0)
  players.push({
    id: 0,
    name: '你',
    isHuman: true,
    chips: INITIAL_CHIPS,
    hand: [],
    currentBet: 0,
    isFolded: false,
    isAllIn: false,
    lastAction: null,
    isActive: false,
    avatarUrl: 'https://picsum.photos/100/100?random=0'
  });
  // Bots
  BOT_NAMES.forEach((name, idx) => {
    players.push({
      id: idx + 1,
      name: name,
      isHuman: false,
      chips: INITIAL_CHIPS,
      hand: [],
      currentBet: 0,
      isFolded: false,
      isAllIn: false,
      lastAction: null,
      isActive: false,
      avatarUrl: `https://picsum.photos/100/100?random=${idx + 1}`
    });
  });
  return players;
};

const App: React.FC = () => {
  const [players, setPlayers] = useState<Player[]>(setupPlayers());
  const [deck, setDeck] = useState<Card[]>([]);
  const [communityCards, setCommunityCards] = useState<Card[]>([]);
  const [phase, setPhase] = useState<GamePhase>(GamePhase.IDLE);
  const [pot, setPot] = useState<number>(0);
  const [currentBet, setCurrentBet] = useState<number>(0); // The highest bet in current round
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(-1);
  const [dealerIndex, setDealerIndex] = useState<number>(0);
  const [minRaise, setMinRaise] = useState<number>(BIG_BLIND);
  const [winners, setWinners] = useState<{name: string, hand: string, score: number}[]>([]);
  const [lastAggressor, setLastAggressor] = useState<number>(-1);

  // Use refs to track state inside timeouts/async without closure staleness
  const playersRef = useRef(players);
  const phaseRef = useRef(phase);
  const currentBetRef = useRef(currentBet);
  
  // Sync refs
  useEffect(() => { playersRef.current = players; }, [players]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { currentBetRef.current = currentBet; }, [currentBet]);

  // --- Game Flow Control ---

  const startNewHand = () => {
    const newDeck = shuffleDeck(createDeck());
    const newPlayers = playersRef.current.map(p => ({
      ...p,
      hand: [],
      currentBet: 0,
      isFolded: p.chips <= 0, // Out of game if no chips
      isAllIn: false,
      lastAction: null,
      lastActionAmount: undefined,
      isActive: false
    })).filter(p => p.chips > 0 || p.isHuman); // Keep human even if bust to show game over

    if (newPlayers.find(p => p.isHuman)?.chips === 0) {
      alert("游戏结束！请刷新页面重新开始。");
      return;
    }

    // Move dealer button
    const newDealerIndex = (dealerIndex + 1) % newPlayers.length;
    setDealerIndex(newDealerIndex);

    // Blinds
    const sbIndex = (newDealerIndex + 1) % newPlayers.length;
    const bbIndex = (newDealerIndex + 2) % newPlayers.length;
    
    // Post Blinds
    let sbAmount = Math.min(SMALL_BLIND, newPlayers[sbIndex].chips);
    newPlayers[sbIndex].chips -= sbAmount;
    newPlayers[sbIndex].currentBet = sbAmount;
    newPlayers[sbIndex].lastAction = PlayerAction.RAISE; // Technically posting blind

    let bbAmount = Math.min(BIG_BLIND, newPlayers[bbIndex].chips);
    newPlayers[bbIndex].chips -= bbAmount;
    newPlayers[bbIndex].currentBet = bbAmount;
    newPlayers[bbIndex].lastAction = PlayerAction.RAISE;

    const initialPot = sbAmount + bbAmount;

    // Deal Cards (2 each)
    newPlayers.forEach(p => {
      p.hand = [newDeck.pop()!, newDeck.pop()!];
    });

    setDeck(newDeck);
    setPlayers(newPlayers);
    setCommunityCards([]);
    setPot(initialPot);
    setCurrentBet(BIG_BLIND);
    setMinRaise(BIG_BLIND);
    setWinners([]);
    setLastAggressor(bbIndex);
    
    setPhase(GamePhase.PRE_FLOP);
    
    // UTG starts (next to BB)
    const startingPlayer = (bbIndex + 1) % newPlayers.length;
    setActivePlayerIndex(startingPlayer);
  };

  // --- Turn Management ---

  useEffect(() => {
    if (phase === GamePhase.IDLE || phase === GamePhase.SHOWDOWN) return;
    
    const currentPlayer = players[activePlayerIndex];
    if (!currentPlayer) return;

    // Skip folded or all-in players
    if (currentPlayer.isFolded || currentPlayer.isAllIn) {
       advanceTurn();
       return;
    }

    // Bot Logic
    if (!currentPlayer.isHuman) {
       const timer = setTimeout(async () => {
         await playBotTurn(currentPlayer);
       }, ANIMATION_DELAY);
       return () => clearTimeout(timer);
    }
  }, [activePlayerIndex, phase, players]);

  const playBotTurn = async (bot: Player) => {
     // Check if everyone else folded? (Handled in advanceTurn check usually, but good to be safe)
     const activePlayers = playersRef.current.filter(p => !p.isFolded);
     if (activePlayers.length === 1) {
       // Auto win logic will trigger in advanceTurn
       advanceTurn();
       return;
     }

     const decision = await getBotDecision(
       bot, 
       communityCards, 
       currentBetRef.current, 
       pot, 
       phaseRef.current, 
       activePlayers.length
     );
     
     handleAction(bot.id, decision.action, decision.amount);
  };

  const handleAction = (playerId: number, action: string, amount?: number) => {
    setPlayers(prevPlayers => {
      const newPlayers = [...prevPlayers];
      const pIndex = newPlayers.findIndex(p => p.id === playerId);
      const p = newPlayers[pIndex];

      if (action === PlayerAction.FOLD) {
        p.isFolded = true;
        p.lastAction = PlayerAction.FOLD;
      } else if (action === PlayerAction.CHECK) {
        p.lastAction = PlayerAction.CHECK;
      } else if (action === PlayerAction.CALL) {
        const toCall = currentBetRef.current - p.currentBet;
        const actualCall = Math.min(toCall, p.chips);
        p.chips -= actualCall;
        p.currentBet += actualCall;
        setPot(old => old + actualCall);
        p.lastAction = PlayerAction.CALL;
        if (p.chips === 0) p.isAllIn = true;
      } else if (action === PlayerAction.RAISE) {
        // Amount comes in as total raise amount (on top of current bet? or to total?)
        // Standardize: 'amount' is the TOTAL bet they want to match + raise
        // Logic: raiseAmount defaults to minRaise if undefined
        
        let targetTotal = 0;
        
        if (amount) {
           // Basic validation usually happens in Controls or Bot logic
           // Here we assume amount is the 'Raise To' amount or the 'Add to pot' amount?
           // Let's treat `amount` as the *additional* chips added to their current stack committed
           // Wait, usually RAISE X means "make the bet X". 
           // Simplification: amount is total chips they put in this round.
           targetTotal = amount; 
        } else {
           // Min raise logic
           targetTotal = currentBetRef.current + minRaise; 
        }
        
        // Cap at chips
        const needed = targetTotal - p.currentBet;
        if (needed >= p.chips) {
          // All In effectively
          p.currentBet += p.chips;
          setPot(old => old + p.chips);
          p.chips = 0;
          p.isAllIn = true;
          p.lastAction = PlayerAction.ALL_IN;
          
          if (p.currentBet > currentBetRef.current) {
            const raiseDiff = p.currentBet - currentBetRef.current;
            setCurrentBet(p.currentBet);
            setMinRaise(Math.max(minRaise, raiseDiff));
            setLastAggressor(pIndex);
          }
        } else {
          p.chips -= needed;
          p.currentBet += needed;
          setPot(old => old + needed);
          p.lastAction = PlayerAction.RAISE;
          p.lastActionAmount = needed;
          
          setCurrentBet(p.currentBet);
          const raiseDiff = p.currentBet - currentBetRef.current;
          setMinRaise(Math.max(minRaise, raiseDiff));
          setLastAggressor(pIndex);
        }
      }

      return newPlayers;
    });

    advanceTurn();
  };

  const advanceTurn = () => {
    const activePlayers = playersRef.current.filter(p => !p.isFolded);
    
    // Check for round end
    // Round ends when:
    // 1. All active players have acted (checked lastAction)
    // 2. All active players (who aren't all-in) have matched the current bet
    
    const notFoldedPlayers = playersRef.current.map((p, i) => ({...p, idx: i})).filter(p => !p.isFolded);
    const potentialActors = notFoldedPlayers.filter(p => !p.isAllIn);

    // If only 1 player left not folded -> Winner
    if (activePlayers.length === 1) {
      handleShowdown([activePlayers[0]]);
      return;
    }

    // If Next player is the Aggressor (and he has acted), betting round is done.
    // However, finding the "Next" player is tricky with index wrapping.
    
    // Simpler check:
    // Have all non-all-in players acted at least once?
    // And do all non-all-in players have currentBet == currentBet?
    
    const allMatched = potentialActors.every(p => p.currentBet === currentBetRef.current);
    const allActed = potentialActors.every(p => p.lastAction !== null && p.lastAction !== PlayerAction.WAITING);
    
    // If everyone is all-in except maybe one person, and bets match, we go to showdown quickly
    const isStandardRoundEnd = allMatched && allActed;

    if (isStandardRoundEnd) {
      nextPhase();
    } else {
      // Find next player
      let nextIdx = (activePlayerIndex + 1) % playersRef.current.length;
      let loopCount = 0;
      while ((playersRef.current[nextIdx].isFolded || playersRef.current[nextIdx].isAllIn) && loopCount < playersRef.current.length) {
        nextIdx = (nextIdx + 1) % playersRef.current.length;
        loopCount++;
      }
      setActivePlayerIndex(nextIdx);
    }
  };

  const nextPhase = () => {
    // Collect bets into pot (visual cleanup mostly, pot is already updated live)
    setPlayers(prev => prev.map(p => ({ ...p, currentBet: 0, lastAction: null, lastActionAmount: 0 })));
    setCurrentBet(0);
    setLastAggressor(-1);
    setMinRaise(BIG_BLIND);

    // Deal Community Cards
    const nextDeck = [...deck];
    let newCommunity = [...communityCards];
    let nextPhaseState = GamePhase.IDLE;

    if (phase === GamePhase.PRE_FLOP) {
      // Burn 1? Nah simpler
      newCommunity.push(nextDeck.pop()!, nextDeck.pop()!, nextDeck.pop()!);
      nextPhaseState = GamePhase.FLOP;
    } else if (phase === GamePhase.FLOP) {
      newCommunity.push(nextDeck.pop()!);
      nextPhaseState = GamePhase.TURN;
    } else if (phase === GamePhase.TURN) {
      newCommunity.push(nextDeck.pop()!);
      nextPhaseState = GamePhase.RIVER;
    } else if (phase === GamePhase.RIVER) {
      nextPhaseState = GamePhase.SHOWDOWN;
    }

    setDeck(nextDeck);
    setCommunityCards(newCommunity);
    setPhase(nextPhaseState);

    if (nextPhaseState === GamePhase.SHOWDOWN) {
      // Determine winner immediately
      const active = playersRef.current.filter(p => !p.isFolded);
      handleShowdown(active);
    } else {
      // Reset turn to small blind (or closest active after dealer)
      let nextIdx = (dealerIndex + 1) % playersRef.current.length;
      while (playersRef.current[nextIdx].isFolded || playersRef.current[nextIdx].isAllIn) {
        nextIdx = (nextIdx + 1) % playersRef.current.length;
        if (nextIdx === dealerIndex) break; // Should not happen if >1 active
      }
      setActivePlayerIndex(nextIdx);
    }
  };

  const handleShowdown = (activePlayers: Player[]) => {
    setPhase(GamePhase.SHOWDOWN);
    setActivePlayerIndex(-1);

    // Evaluate Hands
    const results = activePlayers.map(p => {
       const evalResult = evaluateHand(p.hand, communityCards);
       return { player: p, eval: evalResult };
    });

    // Sort by score desc
    results.sort((a, b) => b.eval.score - a.eval.score);

    // Find winners (could be tie)
    const bestScore = results[0].eval.score;
    const winningEntries = results.filter(r => r.eval.score === bestScore);
    const winnerShare = Math.floor(pot / winningEntries.length);
    // Remainder handling
    const remainder = pot % winningEntries.length;

    setWinners(winningEntries.map(w => ({
      name: w.player.name,
      hand: w.eval.rankName,
      score: w.eval.score
    })));

    // Distribute Chips
    setPlayers(prev => prev.map(p => {
      const winnerIndex = winningEntries.findIndex(w => w.player.id === p.id);
      if (winnerIndex !== -1) {
        // Give share + remainder to first winner
        const extra = winnerIndex === 0 ? remainder : 0;
        return { ...p, chips: p.chips + winnerShare + extra };
      }
      return p;
    }));

    // Reset Timer
    setTimeout(() => {
       startNewHand(); // Auto restart
    }, 5000);
  };

  // --- UI Helpers ---

  // Positions for 6 players (Bottom is User 0)
  // 0: Bottom, 1: Bottom Left, 2: Top Left, 3: Top, 4: Top Right, 5: Bottom Right
  // Wait, standard mapping: 0 (User) -> Bottom Center.
  // Then clockwise.
  const getPositionClass = (index: number) => {
    // Relative index to the human player (0)
    // If human is index 0.
    switch (index) {
      case 0: return "bottom-4 left-1/2 -translate-x-1/2"; // User
      case 1: return "bottom-24 left-4 sm:left-12"; 
      case 2: return "top-24 left-4 sm:left-12";
      case 3: return "top-4 left-1/2 -translate-x-1/2"; // Head on
      case 4: return "top-24 right-4 sm:right-12";
      case 5: return "bottom-24 right-4 sm:right-12";
      default: return "";
    }
  };

  return (
    <div className="w-full h-[100dvh] bg-green-900 overflow-hidden relative font-sans select-none">
      {/* Table Surface */}
      <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(34,197,94,0.1)_0%,rgba(20,83,45,0.9)_80%)]"></div>
      <div className="absolute inset-4 sm:inset-12 md:inset-20 border-[20px] border-green-950 rounded-[200px] shadow-[inset_0_0_50px_rgba(0,0,0,0.6)] bg-green-800 opacity-90 flex items-center justify-center">
         <div className="text-green-900/20 font-black text-6xl sm:text-8xl tracking-widest absolute select-none pointer-events-none">TEXAS HOLDEM</div>
         
         {/* Community Cards */}
         <div className="flex gap-2 sm:gap-4 relative z-10">
            {communityCards.map((card, i) => (
              <div key={card.id} className="animate-fade-in-up" style={{animationDelay: `${i*100}ms`}}>
                <CardComponent card={card} large />
              </div>
            ))}
            {Array.from({length: 5 - communityCards.length}).map((_, i) => (
               <div key={`placeholder-${i}`} className="w-16 h-24 sm:w-20 sm:h-28 border-2 border-green-700/50 rounded-lg"></div>
            ))}
         </div>

         {/* Pot Display */}
         <div className="absolute bottom-32 sm:bottom-40 bg-black/40 px-6 py-2 rounded-full border border-green-600 text-yellow-400 font-mono text-xl shadow-lg backdrop-blur-sm">
            底池: ${pot}
         </div>
         
         {/* Phase Info */}
         {phase === GamePhase.IDLE && (
            <button 
              onClick={startNewHand}
              className="absolute z-50 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-2xl py-4 px-12 rounded-full shadow-[0_0_20px_rgba(234,179,8,0.6)] animate-pulse transition-all"
            >
              发牌
            </button>
         )}

         {/* Winner Banner */}
         {winners.length > 0 && phase === GamePhase.SHOWDOWN && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-black/90 p-6 rounded-xl border-2 border-yellow-500 text-center animate-bounce-in shadow-2xl">
               <div className="text-yellow-400 text-2xl font-bold mb-2">赢家!</div>
               {winners.map((w, i) => (
                 <div key={i} className="text-white text-lg">{w.name} - {w.hand}</div>
               ))}
               <div className="text-gray-400 text-sm mt-4">5秒后开始下一局...</div>
            </div>
         )}
      </div>

      {/* Players */}
      {players.map((p, i) => (
        <PlayerSeat 
          key={p.id}
          player={p}
          isActive={i === activePlayerIndex}
          isDealer={i === dealerIndex}
          positionClass={getPositionClass(i)}
          showCards={p.isHuman || phase === GamePhase.SHOWDOWN}
        />
      ))}

      {/* Human Controls */}
      {players[0] && (
        <Controls 
           disabled={activePlayerIndex !== 0 || phase === GamePhase.IDLE || phase === GamePhase.SHOWDOWN || players[0].isFolded || players[0].isAllIn}
           currentBet={currentBet}
           playerChips={players[0].chips}
           playerCurrentBet={players[0].currentBet}
           minRaise={minRaise}
           onAction={(action, amount) => {
             handleAction(0, action, amount);
           }}
        />
      )}
      
    </div>
  );
};

export default App;