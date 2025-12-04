import { Card, Suit, Rank, HandEvaluation } from '../types';
import { RANK_VALUES } from '../constants';

export const createDeck = (): Card[] => {
  const suits = Object.values(Suit);
  const ranks = Object.values(Rank);
  const deck: Card[] = [];
  
  suits.forEach(suit => {
    ranks.forEach(rank => {
      deck.push({ suit, rank, id: `${rank}${suit}` });
    });
  });
  
  return deck;
};

export const shuffleDeck = (deck: Card[]): Card[] => {
  const newDeck = [...deck];
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
};

// 辅助函数：获取牌的面值
const getVal = (c: Card) => RANK_VALUES[c.rank];

// 强大的牌力评估器 (Base-15 Algorithm)
// Score = (Type * 15^5) + (Card1 * 15^4) + (Card2 * 15^3) ...
export const evaluateHand = (holeCards: Card[], communityCards: Card[]): HandEvaluation => {
  const allCards = [...holeCards, ...communityCards];
  if (allCards.length === 0) return { score: 0, rankName: "等待中", description: "" };

  // 1. 检查同花 (Flush)
  const suits: Record<string, Card[]> = {};
  allCards.forEach(c => {
    if (!suits[c.suit]) suits[c.suit] = [];
    suits[c.suit].push(c);
  });
  const flushSuit = Object.keys(suits).find(s => suits[s].length >= 5);
  const flushCards = flushSuit ? suits[flushSuit].sort((a, b) => getVal(b) - getVal(a)) : [];

  // 2. 检查顺子 (Straight)
  const getStraightHigh = (cards: Card[]): number => {
    const uniqueVals = Array.from(new Set(cards.map(getVal))).sort((a, b) => b - a);
    let consecutive = 0;
    for (let i = 0; i < uniqueVals.length - 1; i++) {
      if (uniqueVals[i] - uniqueVals[i + 1] === 1) {
        consecutive++;
        if (consecutive >= 4) return uniqueVals[i - 3]; // 返回顺子最大牌
      } else {
        consecutive = 0;
      }
    }
    // 特殊情况 A-5 (A, 5, 4, 3, 2)
    if (uniqueVals.includes(14) && uniqueVals.includes(2) && uniqueVals.includes(3) && uniqueVals.includes(4) && uniqueVals.includes(5)) {
      return 5;
    }
    return 0;
  };

  const straightHigh = getStraightHigh(allCards);
  
  // 3. 检查同花顺 (Straight Flush)
  let straightFlushHigh = 0;
  if (flushSuit) {
    straightFlushHigh = getStraightHigh(flushCards);
  }

  // 4. 统计点数 (Pairs, Trips, Quads)
  const counts: Record<number, number> = {};
  allCards.forEach(c => {
    const val = getVal(c);
    counts[val] = (counts[val] || 0) + 1;
  });
  
  const quads = Object.keys(counts).filter(k => counts[parseInt(k)] === 4).map(Number).sort((a, b) => b - a);
  const trips = Object.keys(counts).filter(k => counts[parseInt(k)] === 3).map(Number).sort((a, b) => b - a);
  const pairs = Object.keys(counts).filter(k => counts[parseInt(k)] === 2).map(Number).sort((a, b) => b - a);
  const singles = Object.keys(counts).filter(k => counts[parseInt(k)] === 1).map(Number).sort((a, b) => b - a);

  // 获取踢脚牌 (Kickers)
  const getKickers = (excludeVals: number[], count: number): number[] => {
    return allCards
      .map(getVal)
      .filter(v => !excludeVals.includes(v))
      .sort((a, b) => b - a)
      .slice(0, count);
  };

  const scoreBase = 15;
  const WEIGHT = {
    SF: 8000000,
    QUADS: 7000000,
    FH: 6000000,
    FLUSH: 5000000,
    STRAIGHT: 4000000,
    TRIPS: 3000000,
    TWO_PAIR: 2000000,
    PAIR: 1000000,
    HIGH: 0
  };

  // --- 判定逻辑 ---

  // 同花顺
  if (straightFlushHigh > 0) {
    return {
      score: WEIGHT.SF + straightFlushHigh,
      rankName: straightFlushHigh === 14 ? "皇家同花顺" : "同花顺",
      description: `同花顺 (${straightFlushHigh} 高)`
    };
  }

  // 四条
  if (quads.length > 0) {
    const k = getKickers([quads[0]], 1);
    return {
      score: WEIGHT.QUADS + quads[0] * scoreBase + (k[0] || 0),
      rankName: "四条",
      description: `四条 ${quads[0]}`
    };
  }

  // 葫芦 (3+2 or 3+3)
  if (trips.length > 0 && (trips.length >= 2 || pairs.length > 0)) {
    const t = trips[0];
    const p = trips.length >= 2 ? trips[1] : pairs[0];
    return {
      score: WEIGHT.FH + t * scoreBase + p,
      rankName: "葫芦",
      description: `葫芦 ${t} 配 ${p}`
    };
  }

  // 同花
  if (flushSuit) {
    // Top 5 cards of flush
    const f = flushCards.slice(0, 5).map(getVal);
    const score = WEIGHT.FLUSH + 
                  f[0] * Math.pow(scoreBase, 4) + 
                  f[1] * Math.pow(scoreBase, 3) + 
                  f[2] * Math.pow(scoreBase, 2) + 
                  f[3] * Math.pow(scoreBase, 1) + 
                  f[4];
    return {
      score,
      rankName: "同花",
      description: `同花 (${f[0]} 高)`
    };
  }

  // 顺子
  if (straightHigh > 0) {
    return {
      score: WEIGHT.STRAIGHT + straightHigh,
      rankName: "顺子",
      description: `顺子 (${straightHigh} 高)`
    };
  }

  // 三条
  if (trips.length > 0) {
    const k = getKickers([trips[0]], 2);
    return {
      score: WEIGHT.TRIPS + trips[0] * Math.pow(scoreBase, 2) + k[0] * scoreBase + k[1],
      rankName: "三条",
      description: `三条 ${trips[0]}`
    };
  }

  // 两对
  if (pairs.length >= 2) {
    const p1 = pairs[0];
    const p2 = pairs[1];
    const k = getKickers([p1, p2], 1);
    return {
      score: WEIGHT.TWO_PAIR + p1 * Math.pow(scoreBase, 2) + p2 * scoreBase + (k[0] || 0),
      rankName: "两对",
      description: `两对 ${p1} 和 ${p2}`
    };
  }

  // 一对
  if (pairs.length > 0) {
    const p = pairs[0];
    const k = getKickers([p], 3);
    const score = WEIGHT.PAIR + 
                  p * Math.pow(scoreBase, 3) + 
                  k[0] * Math.pow(scoreBase, 2) + 
                  k[1] * Math.pow(scoreBase, 1) + 
                  k[2];
    return {
      score,
      rankName: "一对",
      description: `一对 ${p}`
    };
  }

  // 高牌
  const k = getKickers([], 5);
  const score = WEIGHT.HIGH + 
                k[0] * Math.pow(scoreBase, 4) + 
                k[1] * Math.pow(scoreBase, 3) + 
                k[2] * Math.pow(scoreBase, 2) + 
                k[3] * Math.pow(scoreBase, 1) + 
                k[4];
                
  return {
    score,
    rankName: "高牌",
    description: `高牌 ${k[0]}`
  };
};