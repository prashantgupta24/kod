import React, { useState, useEffect, useReducer } from 'react';
import { Sparkles, Sword, Crown, Coins, ShieldAlert, ArrowRight, RefreshCw, XCircle, Skull } from 'lucide-react';

/* --- ICONS & ASSETS --- */
const SuitIcon = ({ suit, className }) => {
  switch (suit) {
    case 'hearts': return <span className={`text-red-500 ${className}`}>♥</span>;
    case 'diamonds': return <span className={`text-red-500 ${className}`}>♦</span>;
    case 'clubs': return <span className={`text-slate-900 ${className}`}>♣</span>;
    case 'spades': return <span className={`text-slate-900 ${className}`}>♠</span>;
    default: return null;
  }
};

/* --- GAME LOGIC & CONSTANTS --- */
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const CARD_TYPES = {
  COIN: 'coin',
  ATTACK: 'attack',
  JACK: 'jack',
  QUEEN: 'queen',
  KING: 'king',
  TRUMP: 'trump',
};

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substr(2, 9);

// Deck Generators
const createCoinDeck = () => {
  let deck = [];
  SUITS.forEach(suit => {
    for (let i = 1; i <= 6; i++) {
      deck.push({ id: generateId(), type: CARD_TYPES.COIN, value: i, suit, name: i === 1 ? 'A' : i });
    }
  });
  return shuffle(deck);
};

const createAttackDeck = () => {
  let deck = [];
  SUITS.forEach(suit => {
    [8, 9, 10].forEach(val => {
      deck.push({ id: generateId(), type: CARD_TYPES.ATTACK, value: val, suit, name: val });
    });
  });
  return shuffle(deck); // Ribbon spread in rules, but treated as pile for simplicity here
};

const createTrumpDeck = () => {
  let deck = [{ id: generateId(), type: CARD_TYPES.TRUMP, value: 0, suit: 'joker', name: 'Joker' }];
  SUITS.forEach(suit => {
    deck.push({ id: generateId(), type: CARD_TYPES.TRUMP, value: 7, suit, name: '7' });
  });
  return shuffle(deck);
};

// Utils
const shuffle = (array) => {
  let currentIndex = array.length, randomIndex;
  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
  }
  return array;
};

/* --- COMPONENT: CARD --- */
const Card = ({ card, onClick, isSelected, isHidden, size = 'md' }) => {
  if (!card) return <div className="w-16 h-24 border border-dashed border-gray-300 rounded bg-gray-50/50"></div>;

  const baseClasses = "relative rounded-lg shadow-sm border-2 flex flex-col items-center justify-center transition-transform select-none cursor-pointer hover:scale-105";
  const sizeClasses = size === 'sm' ? "w-12 h-16 text-xs" : "w-20 h-28 text-sm";
  const selectedClasses = isSelected ? "ring-4 ring-blue-400 -translate-y-2 z-10" : "border-gray-200";
  const hiddenClasses = "bg-blue-900 border-blue-800 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-800 to-slate-900";
  
  if (isHidden) {
    return (
      <div className={`${baseClasses} ${sizeClasses} ${hiddenClasses}`} onClick={onClick}>
        <div className="text-blue-400/20 text-4xl">?</div>
      </div>
    );
  }

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const bgColor = card.type === CARD_TYPES.ATTACK ? 'bg-orange-50' 
                : card.type === CARD_TYPES.JACK ? 'bg-purple-50'
                : card.type === CARD_TYPES.QUEEN ? 'bg-pink-50'
                : card.type === CARD_TYPES.KING ? 'bg-yellow-50'
                : 'bg-white';

  return (
    <div className={`${baseClasses} ${sizeClasses} ${selectedClasses} ${bgColor}`} onClick={onClick}>
      <div className="absolute top-1 left-1 font-bold leading-none">
        <span className={isRed ? 'text-red-600' : 'text-slate-900'}>{card.name}</span>
      </div>
      <div className="text-2xl">
        {card.suit === 'joker' ? '🤡' : <SuitIcon suit={card.suit} />}
      </div>
      <div className="absolute bottom-1 right-1 rotate-180 font-bold leading-none">
        <span className={isRed ? 'text-red-600' : 'text-slate-900'}>{card.name}</span>
      </div>
      {/* Type Indicator for Special Cards */}
      {card.type !== 'coin' && card.type !== 'trump' && (
        <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
          {card.type === 'attack' && <Sword size={32} />}
          {card.type === 'jack' && <span className="text-4xl font-serif">J</span>}
          {card.type === 'queen' && <span className="text-4xl font-serif">Q</span>}
          {card.type === 'king' && <span className="text-4xl font-serif">K</span>}
        </div>
      )}
    </div>
  );
};

/* --- MAIN GAME COMPONENT --- */
export default function KingdomOfDreams() {
  const [gameState, setGameState] = useState({
    players: [
      { id: 0, name: 'Player 1', coins: [], inventory: [] },
      { id: 1, name: 'Player 2', coins: [], inventory: [] },
      { id: 2, name: 'Player 3', coins: [], inventory: [] },
      { id: 3, name: 'Player 4', coins: [], inventory: [] },
    ],
    decks: {
      coin: createCoinDeck(),
      attack: createAttackDeck(),
      trump: createTrumpDeck(),
    },
    // Stockpiles for face cards (infinite supply effectively, but standard deck count)
    stock: {
      jack: 4,
      queen: 4,
      king: 1,
    },
    turn: 0,
    phase: 'ACTION_SELECT', // ACTION_SELECT, BUYING, ATTACK_SETUP, DEFENSE_SELECT, RESOLUTION, GAME_OVER
    selectedCards: [], // IDs of cards selected for payment/attack
    attackData: null, // { attackerId, targetId, weaponCard, defenseCard }
    message: "Welcome to Kingdom of Dreams! Player 1's turn.",
    trumpRevealed: false,
    winner: null,
  });

  /* --- HELPERS --- */
  const currentPlayer = gameState.players[gameState.turn];
  
  const getInventoryCount = (player, type) => player.inventory.filter(c => c.type === type).length;
  
  const calculateTotalCoins = (selectedIds) => {
    return currentPlayer.coins
      .filter(c => selectedIds.includes(c.id))
      .reduce((sum, c) => sum + c.value, 0);
  };

  const nextTurn = () => {
    setGameState(prev => {
        // Prevent turn advancement if game is over
        if (prev.phase === 'GAME_OVER' || prev.winner !== null) return prev;
        
        return {
            ...prev,
            turn: (prev.turn + 1) % 4,
            phase: 'ACTION_SELECT',
            selectedCards: [],
            attackData: null,
            trumpRevealed: false,
            message: `Player ${(prev.turn + 1) % 4 + 1}'s turn.`,
        };
    });
  };

  /* --- ACTIONS --- */
  const drawCoin = () => {
    if (gameState.decks.coin.length === 0) {
      setGameState(prev => ({ ...prev, message: "Coin pile empty! Shuffle logic not implemented for brevity." }));
      return;
    }
    const newCoin = gameState.decks.coin[0];
    const newDeck = gameState.decks.coin.slice(1);

    setGameState(prev => {
      const updatedPlayers = [...prev.players];
      updatedPlayers[prev.turn].coins.push(newCoin);
      return {
        ...prev,
        decks: { ...prev.decks, coin: newDeck },
        message: `Player ${prev.turn + 1} drew a coin card (${newCoin.value}).`,
      };
    });
    setTimeout(nextTurn, 1000);
  };

  const startBuy = (type) => {
    // Check Prereqs
    const p = currentPlayer;
    const hasAttack = p.inventory.some(c => c.type === CARD_TYPES.ATTACK);
    const hasJack = p.inventory.some(c => c.type === CARD_TYPES.JACK);
    const hasQueen = p.inventory.some(c => c.type === CARD_TYPES.QUEEN);
    
    // Prerequisite Checks
    if (type === CARD_TYPES.JACK && !hasAttack) {
      setGameState(prev => ({ ...prev, message: "Need an Attack card to buy a Jack!" }));
      return;
    }
    if (type === CARD_TYPES.QUEEN && (!hasAttack || !hasJack)) {
      setGameState(prev => ({ ...prev, message: "Need Attack & Jack to buy Queen!" }));
      return;
    }
    if (type === CARD_TYPES.QUEEN && hasQueen) {
      setGameState(prev => ({ ...prev, message: "You already have a Queen!" }));
      return;
    }
    if (type === CARD_TYPES.KING && (!hasAttack || !hasJack || !hasQueen)) {
      setGameState(prev => ({ ...prev, message: "Need Attack, Jack & Queen to buy King!" }));
      return;
    }

    // Stock Check
    if (type !== CARD_TYPES.ATTACK && gameState.stock[type] <= 0) {
      setGameState(prev => ({ ...prev, message: `No ${type}s left in stock!` }));
      return;
    }

    setGameState(prev => ({
      ...prev,
      phase: 'BUYING',
      buyingType: type,
      message: `Buying ${type.toUpperCase()}. Select coins to pay. Cost: ${getPrice(type)}`,
    }));
  };

  const getPrice = (type) => {
    switch (type) {
      case CARD_TYPES.ATTACK: return 5;
      case CARD_TYPES.JACK: return 10;
      case CARD_TYPES.QUEEN: return 20;
      case CARD_TYPES.KING: return 40;
      default: return 0;
    }
  };

  const confirmBuy = () => {
    const cost = getPrice(gameState.buyingType);
    const payment = calculateTotalCoins(gameState.selectedCards);

    if (payment < cost) {
      setGameState(prev => ({ ...prev, message: `Not enough coins selected! Need ${cost}, have ${payment}.` }));
      return;
    }

    setGameState(prev => {
        // 1. Determine New Card and Deck State
        let newCard;
        let newDecks = { ...prev.decks };
        let newStock = { ...prev.stock };
        
        if (prev.buyingType === CARD_TYPES.ATTACK) {
            if (newDecks.attack.length === 0) {
                 return { ...prev, message: "Attack deck empty!" }; 
            }
            newCard = newDecks.attack[0];
            newDecks.attack = newDecks.attack.slice(1);
        } else {
            // Face cards
            if (newStock[prev.buyingType] <= 0) {
                 return { ...prev, message: `No ${prev.buyingType}s left!` };
            }
            const suitMap = ['spades', 'hearts', 'clubs', 'diamonds'];
            const suit = suitMap[Math.floor(Math.random() * 4)]; 
            newCard = { 
                id: generateId(), 
                type: prev.buyingType, 
                suit: suit, 
                name: prev.buyingType[0].toUpperCase() 
            };
            newStock[prev.buyingType]--;
        }

        // 2. Update Player (Immutable Update)
        const updatedPlayers = prev.players.map(p => {
            if (p.id !== prev.players[prev.turn].id) return p;
            return {
                ...p,
                coins: p.coins.filter(c => !prev.selectedCards.includes(c.id)),
                inventory: [...p.inventory, newCard]
            };
        });

        // 3. Check Win Condition
        let winner = null;
        if (prev.buyingType === CARD_TYPES.KING) {
            winner = prev.players[prev.turn].id;
        }

        const buyerName = prev.players[prev.turn].name;

        return {
            ...prev,
            players: updatedPlayers,
            decks: newDecks,
            stock: newStock,
            winner: winner,
            message: winner !== null ? `${buyerName} BOUGHT THE KING! VICTORY!` : `Bought ${prev.buyingType}!`,
            phase: winner !== null ? 'GAME_OVER' : 'ACTION_SELECT',
            selectedCards: [],
            buyingType: null, 
        };
    });

    // Only advance turn if game didn't just end
    if (gameState.buyingType !== CARD_TYPES.KING) {
        setTimeout(nextTurn, 1500);
    }
  };

  const startAttack = () => {
    const p = currentPlayer;
    const canAttack = p.inventory.some(c => c.type === CARD_TYPES.ATTACK || c.type === CARD_TYPES.JACK);
    if (!canAttack) {
      setGameState(prev => ({ ...prev, message: "You need an Attack or Jack card to attack!" }));
      return;
    }
    setGameState(prev => ({ ...prev, phase: 'ATTACK_SETUP', message: "Select a weapon card from your inventory." }));
  };

  const selectWeapon = (cardId) => {
    const card = currentPlayer.inventory.find(c => c.id === cardId);
    setGameState(prev => ({
        ...prev,
        selectedCards: [cardId], // Mark as selected visually
        attackData: {
            attackerId: prev.turn,
            weaponCard: card,
            targetId: null
        },
        message: "Select a player to attack."
    }));
  };

  const selectTarget = (targetId) => {
    if (targetId === gameState.turn) return;
    
    const attacker = gameState.players[gameState.attackData.attackerId];
    const target = gameState.players[targetId];
    const weapon = gameState.attackData.weaponCard;

    // Rules Check
    // Attack Card: Next/Prev player only. We'll simplify to "Adjacent" (ID +/- 1 mod 4)
    const isAdjacent = (Math.abs(attacker.id - targetId) === 1) || (Math.abs(attacker.id - targetId) === 3);
    
    if (weapon.type === CARD_TYPES.ATTACK) {
        if (!isAdjacent) {
            setGameState(prev => ({...prev, message: "Attack Cards can only hit adjacent players!"}));
            return;
        }
        if (!target.inventory.some(c => c.type === CARD_TYPES.ATTACK)) {
            setGameState(prev => ({...prev, message: "Target has no Attack cards to defend with!"}));
            return;
        }
    } else if (weapon.type === CARD_TYPES.JACK) {
        // Jack can attack anyone
        if (!target.inventory.some(c => c.type === CARD_TYPES.JACK)) {
            setGameState(prev => ({...prev, message: "Target has no Jack to defend with!"}));
            return;
        }
    }

    // Proceed to Defense Phase
    setGameState(prev => ({
        ...prev,
        phase: 'DEFENSE_SELECT',
        attackData: { ...prev.attackData, targetId },
        selectedCards: [], // Clear selection so Defender can select
        message: `${target.name}, you are being attacked! Select a defense card.`
    }));
  };

  const selectDefense = (cardId) => {
    const target = gameState.players[gameState.attackData.targetId];
    const defenseCard = target.inventory.find(c => c.id === cardId);
    
    // Validation
    const weaponType = gameState.attackData.weaponCard.type;
    if (defenseCard.type !== weaponType) {
        setGameState(prev => ({...prev, message: `Must defend with a ${weaponType} card!`}));
        return;
    }

    // Resolve
    resolveAttack(gameState.attackData.weaponCard, defenseCard);
  };

  const resolveAttack = (weapon, defense) => {
    // Determine Winner Logic
    let attackerWins = false;
    let defenderWins = false; // If true, defender takes attacker's card
    let bothLose = false;
    let method = "";

    // Same Suit Rule (Attack Cards only)
    if (weapon.type === CARD_TYPES.ATTACK && weapon.suit === defense.suit) {
        method = "Same Suit: Higher Number Wins";
        if (weapon.value > defense.value) attackerWins = true;
        else defenderWins = true; 
    } else {
        // Trump Rule
        method = "Different Suits: TRUMP PILE RESOLUTION";
        // Shuffle trump pile just in case (though it should be shuffled)
        const currentTrumpDeck = [...gameState.decks.trump]; // already shuffled
        const topCard = currentTrumpDeck[0];

        if (topCard.suit === 'joker') {
            bothLose = true;
            method += " (Joker on Top!)";
        } else {
            // Priority Order
            // Find first index of each suit in the deck to establish hierarchy
            const suitsFound = [];
            for (let c of currentTrumpDeck) {
                if (c.suit !== 'joker' && !suitsFound.includes(c.suit)) {
                    suitsFound.push(c.suit);
                }
            }
            const attackerRank = suitsFound.indexOf(weapon.suit);
            const defenderRank = suitsFound.indexOf(defense.suit);

            // Lower index = Higher Priority (appeared earlier in stack)
            if (attackerRank < defenderRank) attackerWins = true;
            else defenderWins = true;
            
            method += ` (Priority: ${suitsFound.join(' > ')})`;
        }
    }

    setGameState(prev => ({
        ...prev,
        phase: 'RESOLUTION',
        attackData: { ...prev.attackData, defenseCard: defense },
        trumpRevealed: true,
        message: method
    }));

    // Apply Results after delay
    setTimeout(() => {
        setGameState(prev => {
            const updatedPlayers = [...prev.players];
            const attacker = updatedPlayers[prev.attackData.attackerId];
            const defender = updatedPlayers[prev.attackData.targetId];

            if (bothLose) {
                attacker.inventory = attacker.inventory.filter(c => c.id !== weapon.id);
                defender.inventory = defender.inventory.filter(c => c.id !== defense.id);
            } else if (attackerWins) {
                // Attacker gets Defense card
                defender.inventory = defender.inventory.filter(c => c.id !== defense.id);
                attacker.inventory.push(defense);
            } else {
                // Defender gets Weapon card
                attacker.inventory = attacker.inventory.filter(c => c.id !== weapon.id);
                defender.inventory.push(weapon);
            }

            // Reshuffle Trump if it was used
            let newTrumpDeck = prev.decks.trump;
            if (method.includes("TRUMP")) {
                newTrumpDeck = shuffle([...prev.decks.trump]);
            }

            return {
                ...prev,
                players: updatedPlayers,
                decks: { ...prev.decks, trump: newTrumpDeck },
                phase: 'ACTION_SELECT', // Actually turn ends usually
                message: bothLose ? "Both cards lost!" : attackerWins ? "Attacker Won!" : "Defender Won!",
                trumpRevealed: false
            };
        });
        setTimeout(nextTurn, 2000);
    }, 4000);
  };

  const shuffleTrump = () => {
    setGameState(prev => ({
        ...prev,
        decks: { ...prev.decks, trump: shuffle([...prev.decks.trump]) },
        message: "Trump pile shuffled."
    }));
    // Cost an action? Rules say "A player has these options... d) shuffle trump". So yes, ends turn.
    setTimeout(nextTurn, 1000);
  };

  /* --- RENDER HELPERS --- */
  const renderCardList = (cards, ownerId, isHidden = false, selectable = false) => (
    <div className="flex -space-x-8 hover:space-x-2 transition-all p-2 overflow-x-auto min-h-[120px]">
      {cards.map((card, idx) => (
        <div key={card.id} className="transition-all hover:-translate-y-4">
          <Card 
            card={card} 
            isHidden={isHidden}
            size="sm" 
            isSelected={gameState.selectedCards.includes(card.id)}
            onClick={() => {
                if (!selectable) return;
                // Toggle Selection logic
                if (gameState.phase === 'BUYING' && card.type === 'coin' && ownerId === gameState.turn) {
                    setGameState(prev => {
                        const newSelection = prev.selectedCards.includes(card.id)
                             ? prev.selectedCards.filter(id => id !== card.id)
                             : [...prev.selectedCards, card.id];
                        return { ...prev, selectedCards: newSelection };
                    });
                }
                if (gameState.phase === 'ATTACK_SETUP' && ownerId === gameState.turn) {
                    selectWeapon(card.id);
                }
                if (gameState.phase === 'DEFENSE_SELECT' && ownerId === gameState.attackData.targetId) {
                    selectDefense(card.id);
                }
            }}
          />
        </div>
      ))}
    </div>
  );

  if (gameState.winner !== null) {
      return (
        <div className="w-full h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
            <Crown size={128} className="text-yellow-400 mb-8 animate-bounce" />
            <h1 className="text-6xl font-bold mb-4">{gameState.players[gameState.winner].name} Wins!</h1>
            <p className="text-2xl text-slate-400">They have united the Kingdom of Dreams.</p>
            <button 
                onClick={() => window.location.reload()}
                className="mt-12 px-8 py-3 bg-blue-600 rounded-lg hover:bg-blue-500 font-bold"
            >
                Play Again
            </button>
        </div>
      );
  }

  return (
    <div className="w-full min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* HEADER */}
      <div className="bg-slate-900 text-white p-4 shadow-md flex justify-between items-center z-50">
        <div className="flex items-center gap-2">
            <Crown className="text-yellow-400" />
            <h1 className="font-bold text-lg hidden sm:block">Kingdom of Dreams</h1>
        </div>
        <div className="text-center flex-1 mx-4">
            <div className="text-yellow-400 font-bold text-xl">{gameState.message}</div>
            <div className="text-xs text-slate-400">
                Turn: {currentPlayer.name} • Phase: {gameState.phase.replace('_', ' ')}
            </div>
        </div>
        <button className="p-2 bg-slate-800 rounded hover:bg-slate-700" onClick={() => window.open('https://medium.com/@prashantgupta24/kingdom-of-dreams-a-new-card-game-d2635b2f9a33', '_blank')}>Rules</button>
      </div>

      {/* GAME BOARD */}
      <div className="flex-1 relative overflow-hidden p-4 grid grid-cols-1 md:grid-cols-3 grid-rows-[auto_1fr_auto] gap-4">
        
        {/* PLAYER 3 (Top) */}
        <div className="md:col-start-2 flex flex-col items-center justify-start p-2 border rounded bg-white shadow-sm opacity-90">
            <div className={`font-bold mb-2 flex items-center gap-2 ${gameState.turn === 2 ? 'text-blue-600' : 'text-slate-700'}`}>
                {gameState.turn === 2 && <ArrowRight size={16} />} Player 3
            </div>
            {/* Inventory */}
            <div className="flex gap-1 mb-1">
                 {gameState.players[2].inventory.map(c => <div key={c.id} className="w-3 h-4 bg-slate-300 rounded-sm" title={c.type}></div>)}
            </div>
            {/* Coins Hand (Hidden) */}
            <div className="flex -space-x-3">
                {gameState.players[2].coins.map((_, i) => (
                    <div key={i} className="w-8 h-12 bg-blue-900 rounded border border-white"></div>
                ))}
            </div>
            {gameState.phase === 'ATTACK_SETUP' && gameState.turn === 0 && (
                <button onClick={() => selectTarget(2)} className="mt-2 text-xs bg-red-500 text-white px-2 py-1 rounded">Attack</button>
            )}
        </div>

        {/* PLAYER 2 (Left) */}
        <div className="md:row-start-2 flex flex-col items-center justify-center p-2 border rounded bg-white shadow-sm opacity-90">
             <div className={`font-bold mb-2 flex items-center gap-2 ${gameState.turn === 1 ? 'text-blue-600' : 'text-slate-700'}`}>
                {gameState.turn === 1 && <ArrowRight size={16} />} Player 2
            </div>
             <div className="flex flex-col gap-1">
                 {gameState.players[1].inventory.map(c => <div key={c.id} className="w-3 h-3 bg-slate-300 rounded-sm"></div>)}
            </div>
            <div className="flex flex-col -space-y-8 mt-2">
                {gameState.players[1].coins.map((_, i) => (
                    <div key={i} className="w-12 h-8 bg-blue-900 rounded border border-white"></div>
                ))}
            </div>
            {gameState.phase === 'ATTACK_SETUP' && gameState.turn === 0 && (
                <button onClick={() => selectTarget(1)} className="mt-2 text-xs bg-red-500 text-white px-2 py-1 rounded">Attack</button>
            )}
        </div>

        {/* CENTER AREA (Market & Trump) */}
        <div className="md:row-start-2 md:col-start-2 flex flex-col items-center justify-center bg-green-800/10 rounded-xl border-4 border-double border-yellow-600/30 p-4 relative">
            
            {/* ATTACK RESOLUTION OVERLAY */}
            {(gameState.phase === 'DEFENSE_SELECT' || gameState.phase === 'RESOLUTION') && (
                <div className="absolute inset-0 z-20 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-4 rounded-lg text-white">
                    <h2 className="text-2xl font-bold mb-8">
                        {gameState.phase === 'DEFENSE_SELECT' ? '🛡️ Choose Your Defense!' : '⚔️ Clash!'}
                    </h2>
                    <div className="flex items-center gap-12">
                        {/* Attacker Card */}
                        <div className="flex flex-col items-center">
                            <span className="mb-2 font-bold text-red-400">Attacker</span>
                            <Card 
                                card={gameState.attackData.weaponCard} 
                                isHidden={gameState.phase === 'DEFENSE_SELECT'} // Hide until resolution
                            />
                        </div>

                        <div className="text-4xl font-bold">VS</div>

                        {/* Defender Card */}
                        <div className="flex flex-col items-center">
                            <span className="mb-2 font-bold text-blue-400">Defender</span>
                            {gameState.attackData.defenseCard ? (
                                <Card card={gameState.attackData.defenseCard} />
                            ) : (
                                <div className="w-20 h-28 border-2 border-dashed border-white/50 rounded flex items-center justify-center">
                                    <span className="text-sm text-center px-1">Waiting...</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Trump Pile Display (Only visible during resolution) */}
                    {gameState.phase === 'RESOLUTION' && (
                        <div className="mt-8 bg-white/10 p-4 rounded-lg w-full max-w-md">
                            <h3 className="text-center font-bold mb-2">Trump Pile Revealed</h3>
                            <div className="flex justify-center -space-x-4 overflow-hidden">
                                {gameState.decks.trump.map((c, i) => (
                                    <div key={i} className="transform hover:translate-y-[-10px] transition-transform">
                                        <Card card={c} size="sm" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="grid grid-cols-2 gap-8 w-full h-full">
                {/* MARKET */}
                <div className="flex flex-col gap-4 items-center justify-center border-r border-slate-300 pr-4">
                    <h3 className="font-bold text-slate-600 flex items-center gap-1"><Coins size={16}/> Market</h3>
                    <div className="flex gap-4">
                         <div onClick={() => gameState.phase === 'ACTION_SELECT' && drawCoin()} className="cursor-pointer relative group">
                            <div className="w-16 h-24 bg-blue-700 rounded-lg shadow-md border-2 border-white"></div>
                            <span className="absolute -bottom-6 w-full text-center text-xs font-bold text-slate-700">Coins</span>
                            <div className="absolute inset-0 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 font-bold">Draw</div>
                         </div>
                         <div onClick={() => gameState.phase === 'ACTION_SELECT' && startBuy(CARD_TYPES.ATTACK)} className="cursor-pointer relative group">
                            <div className="w-16 h-24 bg-orange-200 rounded-lg shadow-md border-2 border-white flex items-center justify-center"><Sword className="text-orange-800 opacity-50"/></div>
                            <span className="absolute -bottom-6 w-full text-center text-xs font-bold text-slate-700">Atk (5)</span>
                         </div>
                    </div>
                </div>

                {/* SPECIAL SHOP & TRUMP */}
                <div className="flex flex-col gap-2 items-center justify-center">
                    <div className="flex gap-2">
                         {/* Face Cards Shop */}
                         <div onClick={() => gameState.phase === 'ACTION_SELECT' && startBuy(CARD_TYPES.JACK)} className="cursor-pointer flex flex-col items-center">
                             <div className="w-12 h-16 bg-purple-200 rounded border border-purple-400 flex items-center justify-center text-purple-900 font-serif font-bold">J</div>
                             <span className="text-[10px] font-bold mt-1">10</span>
                         </div>
                         <div onClick={() => gameState.phase === 'ACTION_SELECT' && startBuy(CARD_TYPES.QUEEN)} className="cursor-pointer flex flex-col items-center">
                             <div className="w-12 h-16 bg-pink-200 rounded border border-pink-400 flex items-center justify-center text-pink-900 font-serif font-bold">Q</div>
                             <span className="text-[10px] font-bold mt-1">20</span>
                         </div>
                         <div onClick={() => gameState.phase === 'ACTION_SELECT' && startBuy(CARD_TYPES.KING)} className="cursor-pointer flex flex-col items-center">
                             <div className="w-12 h-16 bg-yellow-200 rounded border border-yellow-400 flex items-center justify-center text-yellow-900 font-serif font-bold">K</div>
                             <span className="text-[10px] font-bold mt-1">40</span>
                         </div>
                    </div>
                    
                    {/* Trump Pile (Deck) */}
                    <div className="mt-4 relative" onClick={() => gameState.phase === 'ACTION_SELECT' && shuffleTrump()}>
                         <div className="w-20 h-28 bg-slate-800 rounded border-2 border-slate-600 shadow-xl flex items-center justify-center cursor-pointer hover:bg-slate-700">
                             <span className="text-slate-500 font-bold rotate-45 text-2xl">?</span>
                         </div>
                         <span className="absolute -bottom-6 w-full text-center text-xs font-bold text-slate-700">Trump</span>
                    </div>
                </div>
            </div>
        </div>

        {/* PLAYER 4 (Right) */}
        <div className="md:row-start-2 md:col-start-3 flex flex-col items-center justify-center p-2 border rounded bg-white shadow-sm opacity-90">
             <div className={`font-bold mb-2 flex items-center gap-2 ${gameState.turn === 3 ? 'text-blue-600' : 'text-slate-700'}`}>
                {gameState.turn === 3 && <ArrowRight size={16} />} Player 4
            </div>
             <div className="flex flex-col gap-1">
                 {gameState.players[3].inventory.map(c => <div key={c.id} className="w-3 h-3 bg-slate-300 rounded-sm"></div>)}
            </div>
            <div className="flex flex-col -space-y-8 mt-2">
                {gameState.players[3].coins.map((_, i) => (
                    <div key={i} className="w-12 h-8 bg-blue-900 rounded border border-white"></div>
                ))}
            </div>
            {gameState.phase === 'ATTACK_SETUP' && gameState.turn === 0 && (
                <button onClick={() => selectTarget(3)} className="mt-2 text-xs bg-red-500 text-white px-2 py-1 rounded">Attack</button>
            )}
        </div>

        {/* CURRENT PLAYER (Bottom - Always Player 1 for Demo, or Rotate logic could be added) */}
        {/* For simplicity in this single view, we assume a "Hotseat" where the bottom panel updates to the current turn player */}
        <div className="md:col-start-2 md:col-span-1 p-4 bg-white rounded-t-xl shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-10 transition-colors duration-500 border-t-4 border-blue-500">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        {currentPlayer.name} <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full uppercase tracking-wider">Active Turn</span>
                    </h2>
                    <div className="text-sm text-slate-500">
                        Wealth: {currentPlayer.coins.reduce((a, b) => a + b.value, 0)} coins | Selected: {calculateTotalCoins(gameState.selectedCards)}
                    </div>
                </div>
                
                {/* ACTION BUTTONS */}
                <div className="flex gap-2">
                    {gameState.phase === 'ACTION_SELECT' && (
                        <>
                             <button onClick={startAttack} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded shadow flex items-center gap-2">
                                <Sword size={16}/> Attack
                             </button>
                             {/* Shuffle is handled by clicking trump pile, Buy/Draw by clicking piles */}
                        </>
                    )}
                    
                    {gameState.phase === 'BUYING' && (
                        <>
                             <button onClick={confirmBuy} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded shadow flex items-center gap-2">
                                <Coins size={16}/> Confirm Buy
                             </button>
                             <button onClick={() => setGameState(prev => ({...prev, phase: 'ACTION_SELECT', selectedCards: []}))} className="bg-slate-400 hover:bg-slate-500 text-white px-4 py-2 rounded shadow">
                                Cancel
                             </button>
                        </>
                    )}

                    {gameState.phase === 'ATTACK_SETUP' && (
                         <button onClick={() => setGameState(prev => ({...prev, phase: 'ACTION_SELECT', selectedCards: []}))} className="bg-slate-400 hover:bg-slate-500 text-white px-4 py-2 rounded shadow">
                            Cancel Attack
                         </button>
                    )}
                </div>
            </div>

            {/* HAND / INVENTORY AREA */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-xs font-bold text-slate-400 uppercase">Inventory (Weapons/Face)</span>
                    <div className="min-h-[100px] overflow-x-auto">
                        {renderCardList(currentPlayer.inventory, currentPlayer.id, false, gameState.phase === 'ATTACK_SETUP' || gameState.phase === 'DEFENSE_SELECT')}
                    </div>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-xs font-bold text-slate-400 uppercase">Coins (Wallet)</span>
                    <div className="min-h-[100px]">
                        {renderCardList(currentPlayer.coins, currentPlayer.id, false, gameState.phase === 'BUYING')}
                    </div>
                </div>
            </div>
        </div>

      </div>

      {/* Target Selection Overlay Helper (Mobile friendly) */}
      {gameState.phase === 'ATTACK_SETUP' && gameState.attackData.weaponCard && !gameState.attackData.targetId && (
        <div className="absolute inset-0 z-0 bg-black/10 pointer-events-none flex items-center justify-center">
            <div className="bg-white px-4 py-2 rounded-full shadow-lg font-bold animate-pulse text-red-600">
                Tap an opponent's Attack button to target!
            </div>
        </div>
      )}
    </div>
  );
}
