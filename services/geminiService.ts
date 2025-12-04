import { GoogleGenAI, Type } from "@google/genai";
import { Card, Player, GamePhase } from '../types';

const getModel = () => {
    // Check various sources for the API key:
    // The guidelines mandate using process.env.API_KEY exclusively.
    // Removed import.meta.env usage which was causing TypeScript errors.
    const apiKey = process.env.API_KEY;
    
    if (!apiKey) {
      console.warn("API Key is missing. Bots will play randomly.");
      return null;
    }
    const ai = new GoogleGenAI({ apiKey });
    return ai.models;
};

export const getBotDecision = async (
  bot: Player,
  communityCards: Card[],
  currentBet: number,
  potTotal: number,
  phase: GamePhase,
  activePlayersCount: number
): Promise<{ action: 'FOLD' | 'CALL' | 'RAISE' | 'CHECK'; amount?: number }> => {
  
  const models = getModel();
  
  // Fallback simple logic if API key is missing
  if (!models) {
    return fallbackLogic(bot, currentBet);
  }

  const handStr = bot.hand.map(c => `${c.rank}${c.suit}`).join(',');
  const communityStr = communityCards.map(c => `${c.rank}${c.suit}`).join(',');
  const costToCall = currentBet - bot.currentBet;

  const prompt = `
    You are a professional poker player playing 6-max Texas Hold'em.
    
    Game State:
    - Your Hand: [${handStr}]
    - Community Cards: [${communityStr}]
    - Phase: ${phase}
    - Pot Size: ${potTotal}
    - Chips in your stack: ${bot.chips}
    - Cost to Call: ${costToCall}
    - Players Active: ${activePlayersCount}
    
    Make a decision. 
    - If cost to call is 0, prefer CHECK over CALL.
    - If you have a very strong hand, RAISE.
    - If you have a weak hand and cost is high, FOLD.
    
    Return JSON.
  `;

  try {
    const response = await models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING, enum: ['FOLD', 'CALL', 'RAISE', 'CHECK'] },
            amount: { type: Type.INTEGER }
          },
          required: ['action']
        }
      }
    });

    const json = JSON.parse(response.text || '{}');
    
    // Validate output slightly
    if (json.action === 'RAISE' && (!json.amount || json.amount < costToCall * 2)) {
        json.amount = Math.min(bot.chips, costToCall + (potTotal * 0.5)); // Default raise size
    }

    // Safety checks against illegal moves
    if (json.action === 'CHECK' && costToCall > 0) json.action = 'FOLD'; // Can't check if there's a bet
    if (json.action === 'RAISE' && bot.chips <= costToCall) json.action = 'CALL'; // Not enough to raise effectively

    return json;

  } catch (error) {
    console.error("Gemini API Error:", error);
    return fallbackLogic(bot, currentBet);
  }
};

const fallbackLogic = (bot: Player, currentBet: number): { action: 'FOLD' | 'CALL' | 'RAISE' | 'CHECK'; amount?: number } => {
    const cost = currentBet - bot.currentBet;
    if (cost === 0) return { action: 'CHECK' };
    
    // Very dumb random logic
    const r = Math.random();
    if (r > 0.8 && bot.chips > cost * 2) return { action: 'RAISE', amount: cost * 2 };
    if (r > 0.3 || cost < bot.chips * 0.1) return { action: 'CALL' };
    return { action: 'FOLD' };
};