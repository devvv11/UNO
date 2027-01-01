import { createOfficialDeck, randomDiscardOffset, randomDiscardRotation, shuffleDeck } from './deck.js';
import { calculateHandPoints, hasMatchingColor, isCardPlayable, isJumpInMatch, } from './rules.js';
export const DEFAULT_SETTINGS = {
    mode: 'classic',
    fast3MinTimer: false,
    turnTimerSeconds: 10,
    jumpIn: false,
    sevenZero: true,
    stacking: true,
    drawUntilPlay: false,
    discardAll: false,
};
export class GameRoom {
    roomCode;
    phase = 'lobby';
    settings = { ...DEFAULT_SETTINGS };
    players = [];
    drawPile = [];
    discardPile = [];
    direction = 1;
    activeColor = 'red';
    currentTurnIndex = 0;
    pendingDrawStack = 0;
    pendingDrawType = null;
    pendingChallenge = null;
    pendingDrawnPlay = null;
    pendingSwapChoice = null;
    unoVulnerablePlayerId = null;
    countdownEndsAt = null;
    shuffleEndsAt = null;
    dealingEndsAt = null;
    turnExpiresAt = null;
    matchExpiresAt = null;
    countdownTimerHandle = null;
    dealCompleteTimerHandle = null;
    turnTimerHandle = null;
    matchTimerHandle = null;
    winner = null;
    callbacks;
    constructor(roomCode, callbacks) {
        this.roomCode = roomCode;
        this.callbacks = callbacks;
    }
    destroy() {
        this.clearTimers();
    }
    clearTimers() {
        if (this.countdownTimerHandle) {
            clearTimeout(this.countdownTimerHandle);
            this.countdownTimerHandle = null;
        }
        if (this.dealCompleteTimerHandle) {
            clearTimeout(this.dealCompleteTimerHandle);
            this.dealCompleteTimerHandle = null;
        }
        if (this.turnTimerHandle) {
            clearTimeout(this.turnTimerHandle);
            this.turnTimerHandle = null;
        }
        if (this.matchTimerHandle) {
            clearTimeout(this.matchTimerHandle);
            this.matchTimerHandle = null;
        }
    }
    addPlayer(socketId, name, avatar, avatarColor, sessionToken) {
        if (this.phase !== 'lobby') {
            return { ok: false, error: 'Game is already in progress.' };
        }
        if (this.players.length >= 10) {
            return { ok: false, error: 'Room is full (max 10 players).' };
        }
        const cleanName = name.trim().slice(0, 16) || `Player ${this.players.length + 1}`;
        const seatIndex = this.players.length;
        const teamIndex = (seatIndex % 2);
        const player = {
            id: `p_${Math.random().toString(36).slice(2, 10)}`,
            socketId,
            sessionToken,
            name: cleanName,
            avatar: avatar || '😎',
            avatarColor: avatarColor || '#ef4444',
            seatIndex,
            teamIndex,
            hand: [],
            hasCalledUno: false,
            connected: true,
            isHost: this.players.length === 0,
            roundsWon: 0,
        };
        this.players.push(player);
        this.recomputeTeams();
        this.callbacks.onStateChange(this);
        return { ok: true, player };
    }
    reconnectPlayer(sessionToken, newSocketId) {
        const player = this.players.find((p) => p.sessionToken === sessionToken);
        if (!player)
            return null;
        player.socketId = newSocketId;
        player.connected = true;
        this.callbacks.onStateChange(this);
        return player;
    }
    markDisconnected(socketId) {
        const player = this.players.find((p) => p.socketId === socketId);
        if (!player)
            return null;
        player.connected = false;
        this.callbacks.onStateChange(this);
        return player;
    }
    removePlayer(playerId) {
        const idx = this.players.findIndex((p) => p.id === playerId);
        if (idx === -1)
            return;
        const wasHost = this.players[idx].isHost;
        this.players.splice(idx, 1);
        this.players.forEach((p, i) => {
            p.seatIndex = i;
        });
        this.recomputeTeams();
        if (wasHost && this.players.length > 0) {
            const nextConnected = this.players.find((p) => p.connected) || this.players[0];
            nextConnected.isHost = true;
        }
        if (this.phase === 'playing' && this.players.length < 2) {
            this.endGameByTimeOrForfeit();
            return;
        }
        if (this.phase === 'playing' && this.currentTurnIndex >= this.players.length) {
            this.currentTurnIndex = 0;
        }
        this.callbacks.onStateChange(this);
    }
    recomputeTeams() {
        this.players.forEach((p, i) => {
            p.seatIndex = i;
            p.teamIndex = (i % 2); // Opposite seats in 4-player 2v2: 0&2 vs 1&3
        });
    }
    swapSeatsInLobby(requesterId, targetPlayerId) {
        if (this.phase !== 'lobby')
            return;
        const reqIdx = this.players.findIndex((p) => p.id === requesterId);
        if (reqIdx === -1)
            return;
        if (targetPlayerId) {
            const tgtIdx = this.players.findIndex((p) => p.id === targetPlayerId);
            if (tgtIdx === -1 || tgtIdx === reqIdx)
                return;
            [this.players[reqIdx], this.players[tgtIdx]] = [this.players[tgtIdx], this.players[reqIdx]];
        }
        else if (this.players.length > 1) {
            const nextIdx = (reqIdx + 1) % this.players.length;
            [this.players[reqIdx], this.players[nextIdx]] = [this.players[nextIdx], this.players[reqIdx]];
        }
        this.recomputeTeams();
        this.callbacks.onStateChange(this);
    }
    updateSettings(requesterId, patch) {
        if (this.phase !== 'lobby')
            return;
        const player = this.players.find((p) => p.id === requesterId);
        if (!player?.isHost)
            return;
        const next = { ...this.settings, ...patch };
        if (patch.mode === 'go_wild') {
            next.stacking = true;
            next.drawUntilPlay = true;
            next.discardAll = true;
        }
        else if (patch.mode === 'classic') {
            next.stacking = true;
            next.drawUntilPlay = false;
            next.discardAll = false;
        }
        else if (patch.mode === '2v2') {
            next.stacking = true;
            next.drawUntilPlay = false;
            next.discardAll = false;
        }
        this.settings = next;
        this.callbacks.onStateChange(this);
    }
    startGame(requesterId) {
        const player = this.players.find((p) => p.id === requesterId);
        if (!player?.isHost && this.phase === 'lobby') {
            return { ok: false, error: 'Only the host can start the game.' };
        }
        if (this.players.length < 2) {
            return { ok: false, error: 'Need at least 2 players to start.' };
        }
        if (this.settings.mode === '2v2' && this.players.length !== 4) {
            return { ok: false, error: '2v2 Team Mode requires exactly 4 players.' };
        }
        this.clearTimers();
        this.phase = 'playing';
        this.winner = null;
        this.direction = 1;
        this.currentTurnIndex = 0;
        this.pendingDrawStack = 0;
        this.pendingDrawType = null;
        this.pendingChallenge = null;
        this.pendingDrawnPlay = null;
        this.pendingSwapChoice = null;
        this.unoVulnerablePlayerId = null;
        this.drawPile = createOfficialDeck();
        this.discardPile = [];
        for (const p of this.players) {
            p.hand = [];
            p.hasCalledUno = false;
            for (let i = 0; i < 7; i++) {
                const card = this.drawPile.pop();
                if (card)
                    p.hand.push(card);
            }
        }
        // Flip top card (Official: if Wild Draw Four, return & reshuffle)
        let firstCard = this.drawPile.pop();
        while (firstCard.value === 'wild4') {
            this.drawPile.unshift(firstCard);
            this.drawPile = shuffleDeck(this.drawPile);
            firstCard = this.drawPile.pop();
        }
        firstCard.rotation = randomDiscardRotation();
        Object.assign(firstCard, randomDiscardOffset());
        this.discardPile.push(firstCard);
        const colors = ['red', 'yellow', 'green', 'blue'];
        this.activeColor =
            firstCard.color === 'wild'
                ? colors[Math.floor(Math.random() * colors.length)]
                : firstCard.color;
        // Apply first card action per official rules
        if (firstCard.value === 'skip') {
            this.advanceTurn(1);
        }
        else if (firstCard.value === 'reverse') {
            this.direction = -1;
            if (this.players.length === 2) {
                this.advanceTurn(1);
            }
            else {
                this.currentTurnIndex = this.players.length - 1;
            }
        }
        else if (firstCard.value === 'draw2') {
            const victim = this.players[0];
            const drawn = this.drawCardsInternal(2);
            victim.hand.push(...drawn);
            this.advanceTurn(1);
        }
        const COUNTDOWN_MS = 3000;
        const SHUFFLE_MS = 1100;
        const stepMs = this.players.length > 5 ? 100 : 140;
        const dealMs = this.players.length * 7 * stepMs + 400;
        this.countdownEndsAt = Date.now() + COUNTDOWN_MS;
        this.shuffleEndsAt = this.countdownEndsAt + SHUFFLE_MS;
        this.dealingEndsAt = this.shuffleEndsAt + dealMs;
        this.turnExpiresAt = null;
        this.matchExpiresAt = null;
        this.countdownTimerHandle = setTimeout(() => {
            this.countdownTimerHandle = null;
            this.callbacks.onEffect(this, { type: 'deal', playerCount: this.players.length });
        }, COUNTDOWN_MS);
        this.dealCompleteTimerHandle = setTimeout(() => {
            this.dealCompleteTimerHandle = null;
            this.countdownEndsAt = null;
            this.shuffleEndsAt = null;
            this.dealingEndsAt = null;
            if (this.settings.fast3MinTimer) {
                this.matchExpiresAt = Date.now() + 180_000;
                this.matchTimerHandle = setTimeout(() => {
                    this.endGameByTimeOrForfeit();
                }, 180_000);
            }
            this.scheduleTurnTimer();
            this.callbacks.onStateChange(this);
        }, COUNTDOWN_MS + SHUFFLE_MS + dealMs);
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    rematch(requesterId) {
        if (this.phase !== 'post_game') {
            return { ok: false, error: 'Game is not finished yet.' };
        }
        // Allow any connected player or host to trigger rematch
        const exists = this.players.some((p) => p.id === requesterId);
        if (!exists)
            return { ok: false, error: 'Player not found.' };
        return this.startGame(this.players.find((p) => p.isHost)?.id || requesterId);
    }
    drawCardsInternal(count) {
        const drawn = [];
        for (let i = 0; i < count; i++) {
            if (this.drawPile.length === 0) {
                if (this.discardPile.length <= 1)
                    break;
                const top = this.discardPile.pop();
                const recycled = this.discardPile.map((c) => ({
                    ...c,
                    rotation: undefined,
                    offsetX: undefined,
                    offsetY: undefined,
                }));
                this.drawPile = shuffleDeck(recycled);
                this.discardPile = [top];
                this.callbacks.onEffect(this, { type: 'deck_reshuffled' });
            }
            const card = this.drawPile.pop();
            if (card)
                drawn.push(card);
        }
        return drawn;
    }
    advanceTurn(steps = 1) {
        const n = this.players.length;
        if (n === 0)
            return;
        this.currentTurnIndex = (((this.currentTurnIndex + this.direction * steps) % n) + n) % n;
    }
    scheduleTurnTimer() {
        if (this.turnTimerHandle) {
            clearTimeout(this.turnTimerHandle);
            this.turnTimerHandle = null;
        }
        if (this.phase !== 'playing' || this.settings.turnTimerSeconds === 0) {
            this.turnExpiresAt = null;
            return;
        }
        const ms = this.settings.turnTimerSeconds * 1000;
        this.turnExpiresAt = Date.now() + ms;
        this.turnTimerHandle = setTimeout(() => {
            this.handleTurnTimeout();
        }, ms);
    }
    handleTurnTimeout() {
        if (this.phase !== 'playing')
            return;
        if (this.pendingChallenge) {
            this.respondChallenge(this.pendingChallenge.challengerId, false);
            return;
        }
        if (this.pendingSwapChoice) {
            const idx = this.players.findIndex((p) => p.id === this.pendingSwapChoice);
            const next = this.players[(idx + 1) % this.players.length];
            if (next)
                this.chooseSwapTarget(this.pendingSwapChoice, next.id);
            return;
        }
        if (this.pendingDrawnPlay) {
            this.playDrawnCard(this.pendingDrawnPlay.playerId, false);
            return;
        }
        const current = this.players[this.currentTurnIndex];
        if (!current)
            return;
        if (this.pendingDrawStack > 0) {
            this.drawCard(current.id);
            return;
        }
        // Auto-draw 1 and pass
        const drawn = this.drawCardsInternal(1);
        current.hand.push(...drawn);
        current.hasCalledUno = false;
        if (drawn.length > 0) {
            this.callbacks.onEffect(this, { type: 'card_drawn', playerId: current.id, count: drawn.length });
        }
        this.advanceTurn(1);
        this.scheduleTurnTimer();
        this.callbacks.onStateChange(this);
    }
    playCard(playerId, cardId, chosenColor, discardAllSameColor = false) {
        if (this.phase !== 'playing')
            return { ok: false, error: 'Game is not active.' };
        if (this.dealingEndsAt && Date.now() < this.dealingEndsAt) {
            return { ok: false, error: 'Please wait for cards to finish dealing.' };
        }
        if (this.pendingChallenge)
            return { ok: false, error: 'Waiting for Wild +4 challenge decision.' };
        if (this.pendingSwapChoice)
            return { ok: false, error: 'Waiting for 7-0 hand swap target.' };
        if (this.pendingDrawnPlay)
            return { ok: false, error: 'Choose to Play or Pass the drawn card.' };
        const playerIdx = this.players.findIndex((p) => p.id === playerId);
        if (playerIdx === -1)
            return { ok: false, error: 'Player not found.' };
        const player = this.players[playerIdx];
        const cardIdx = player.hand.findIndex((c) => c.id === cardId);
        if (cardIdx === -1)
            return { ok: false, error: 'Card not in hand.' };
        const card = player.hand[cardIdx];
        const topCard = this.discardPile[this.discardPile.length - 1];
        const isMyTurn = playerIdx === this.currentTurnIndex;
        let isJumpIn = false;
        if (!isMyTurn) {
            if (this.settings.jumpIn && this.pendingDrawStack === 0 && isJumpInMatch(card, topCard)) {
                isJumpIn = true;
                this.currentTurnIndex = playerIdx;
            }
            else {
                return { ok: false, error: 'Not your turn.' };
            }
        }
        else {
            if (!isCardPlayable(card, topCard, this.activeColor, this.pendingDrawStack, this.pendingDrawType, this.settings)) {
                return { ok: false, error: 'Card cannot be played right now.' };
            }
        }
        if ((card.value === 'wild' || card.value === 'wild4') && !chosenColor) {
            return { ok: false, error: 'Please pick a color for your Wild card.' };
        }
        // Clear any previous player's UNO vulnerability once a new play happens
        if (this.unoVulnerablePlayerId && this.unoVulnerablePlayerId !== player.id) {
            this.unoVulnerablePlayerId = null;
        }
        // Check legality of Wild +4 BEFORE removing it from hand
        const prevActiveColor = this.activeColor;
        const wild4Legal = !hasMatchingColor(player.hand, prevActiveColor);
        // Remove played card (and optionally all cards of same color in Go Wild Discard All)
        let playedCount = 1;
        player.hand.splice(cardIdx, 1);
        card.rotation = randomDiscardRotation();
        Object.assign(card, randomDiscardOffset());
        this.discardPile.push(card);
        if (discardAllSameColor && this.settings.discardAll && card.color !== 'wild') {
            const extraIndices = [];
            player.hand.forEach((c, idx) => {
                if (c.color === card.color)
                    extraIndices.push(idx);
            });
            for (let i = extraIndices.length - 1; i >= 0; i--) {
                const [extra] = player.hand.splice(extraIndices[i], 1);
                extra.rotation = randomDiscardRotation();
                Object.assign(extra, randomDiscardOffset());
                this.discardPile.push(extra);
                playedCount += 1;
            }
        }
        // Update active color
        if (card.color === 'wild') {
            this.activeColor = chosenColor;
        }
        else {
            this.activeColor = card.color;
        }
        this.callbacks.onEffect(this, {
            type: 'card_played',
            playerId: player.id,
            card,
            count: playedCount,
            jumpIn: isJumpIn,
        });
        // Check UNO vulnerability (2 -> 1)
        if (player.hand.length === 1) {
            if (!player.hasCalledUno) {
                this.unoVulnerablePlayerId = player.id;
            }
        }
        else {
            player.hasCalledUno = false;
            if (this.unoVulnerablePlayerId === player.id) {
                this.unoVulnerablePlayerId = null;
            }
        }
        // Check immediate win (0 cards left)
        if (player.hand.length === 0) {
            this.finishGameWithWinner(player);
            return { ok: true };
        }
        // Apply card effects
        if (card.value === 'skip') {
            this.advanceTurn(1);
            const skipped = this.players[this.currentTurnIndex];
            this.callbacks.onEffect(this, {
                type: 'skip',
                targetPlayerId: skipped.id,
                byPlayerId: player.id,
            });
            this.advanceTurn(1);
        }
        else if (card.value === 'reverse') {
            this.direction = (this.direction * -1);
            const actedAsSkip = this.players.length === 2;
            this.callbacks.onEffect(this, {
                type: 'reverse',
                direction: this.direction,
                byPlayerId: player.id,
                actedAsSkip,
            });
            if (actedAsSkip) {
                // In 2-player game, Reverse acts as Skip -> current player goes again
            }
            else {
                this.advanceTurn(1);
            }
        }
        else if (card.value === 'draw2') {
            this.pendingDrawStack += 2;
            this.pendingDrawType = 'draw2';
            this.advanceTurn(1);
        }
        else if (card.value === 'wild4') {
            this.pendingDrawStack += 4;
            this.pendingDrawType = 'wild4';
            this.advanceTurn(1);
        }
        else if (this.settings.sevenZero && card.value === '0') {
            this.rotateAllHands();
            this.advanceTurn(1);
        }
        else if (this.settings.sevenZero && card.value === '7') {
            if (this.players.length === 2) {
                const other = this.players.find((p) => p.id !== player.id);
                this.swapHands(player, other);
                this.advanceTurn(1);
            }
            else {
                this.pendingSwapChoice = player.id;
            }
        }
        else {
            this.advanceTurn(1);
        }
        this.scheduleTurnTimer();
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    rotateAllHands() {
        const n = this.players.length;
        if (n < 2)
            return;
        const hands = this.players.map((p) => p.hand);
        for (let i = 0; i < n; i++) {
            const fromIdx = (((i - this.direction) % n) + n) % n;
            this.players[i].hand = hands[fromIdx];
            this.players[i].hasCalledUno = this.players[i].hand.length === 1;
        }
        this.callbacks.onEffect(this, { type: 'rotate_hands', direction: this.direction });
    }
    swapHands(a, b) {
        const temp = a.hand;
        a.hand = b.hand;
        b.hand = temp;
        a.hasCalledUno = a.hand.length === 1;
        b.hasCalledUno = b.hand.length === 1;
        this.callbacks.onEffect(this, { type: 'swap_hands', playerAId: a.id, playerBId: b.id });
    }
    chooseSwapTarget(playerId, targetPlayerId) {
        if (this.phase !== 'playing' || this.pendingSwapChoice !== playerId) {
            return { ok: false, error: 'No hand swap pending.' };
        }
        if (playerId === targetPlayerId) {
            return { ok: false, error: 'Choose another player to swap with.' };
        }
        const player = this.players.find((p) => p.id === playerId);
        const target = this.players.find((p) => p.id === targetPlayerId);
        if (!player || !target)
            return { ok: false, error: 'Player not found.' };
        this.pendingSwapChoice = null;
        this.swapHands(player, target);
        this.advanceTurn(1);
        this.scheduleTurnTimer();
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    respondChallenge(playerId, challenge) {
        if (this.phase !== 'playing' || !this.pendingChallenge) {
            return { ok: false, error: 'No challenge pending.' };
        }
        if (this.pendingChallenge.challengerId !== playerId) {
            return { ok: false, error: 'Not your decision.' };
        }
        const { challengerId, offenderId, wasLegal, drawCount } = this.pendingChallenge;
        const challenger = this.players.find((p) => p.id === challengerId);
        const offender = this.players.find((p) => p.id === offenderId);
        this.pendingChallenge = null;
        if (!challenge) {
            // Accepted +4
            const drawn = this.drawCardsInternal(drawCount);
            challenger.hand.push(...drawn);
            challenger.hasCalledUno = false;
            this.callbacks.onEffect(this, {
                type: 'draw_penalty',
                targetPlayerId: challenger.id,
                amount: drawCount,
                byPlayerId: offender.id,
            });
            this.advanceTurn(1);
        }
        else if (!wasLegal) {
            // Challenge succeeded! Offender cheated -> offender draws 4, challenger keeps turn!
            const drawn = this.drawCardsInternal(drawCount);
            offender.hand.push(...drawn);
            offender.hasCalledUno = false;
            this.callbacks.onEffect(this, {
                type: 'challenge_result',
                challengerId,
                offenderId,
                wasIllegal: true,
                penaltyAmount: drawCount,
            });
        }
        else {
            // Challenge failed! Challenger draws 6 (4 + 2 penalty) and loses turn!
            const penalty = drawCount + 2;
            const drawn = this.drawCardsInternal(penalty);
            challenger.hand.push(...drawn);
            challenger.hasCalledUno = false;
            this.callbacks.onEffect(this, {
                type: 'challenge_result',
                challengerId,
                offenderId,
                wasIllegal: false,
                penaltyAmount: penalty,
            });
            this.advanceTurn(1);
        }
        this.scheduleTurnTimer();
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    drawCard(playerId) {
        if (this.phase !== 'playing')
            return { ok: false, error: 'Game is not active.' };
        if (this.dealingEndsAt && Date.now() < this.dealingEndsAt) {
            return { ok: false, error: 'Please wait for cards to finish dealing.' };
        }
        if (this.pendingChallenge)
            return { ok: false, error: 'Respond to Wild +4 first.' };
        if (this.pendingSwapChoice)
            return { ok: false, error: 'Choose a player to swap hands with.' };
        if (this.pendingDrawnPlay)
            return { ok: false, error: 'Choose Play or Pass for your drawn card.' };
        const current = this.players[this.currentTurnIndex];
        if (!current || current.id !== playerId) {
            return { ok: false, error: 'Not your turn.' };
        }
        if (this.unoVulnerablePlayerId && this.unoVulnerablePlayerId !== playerId) {
            this.unoVulnerablePlayerId = null;
        }
        // Accepting stacked draw (+2/+4)
        if (this.pendingDrawStack > 0) {
            const amount = this.pendingDrawStack;
            const drawn = this.drawCardsInternal(amount);
            current.hand.push(...drawn);
            current.hasCalledUno = false;
            this.pendingDrawStack = 0;
            this.pendingDrawType = null;
            this.callbacks.onEffect(this, {
                type: 'draw_penalty',
                targetPlayerId: current.id,
                amount: drawn.length,
            });
            this.advanceTurn(1);
            this.scheduleTurnTimer();
            this.callbacks.onStateChange(this);
            return { ok: true };
        }
        const topCard = this.discardPile[this.discardPile.length - 1];
        if (this.settings.drawUntilPlay) {
            let drawnTotal = 0;
            let lastPlayable = null;
            for (let guard = 0; guard < 20; guard++) {
                const [card] = this.drawCardsInternal(1);
                if (!card)
                    break;
                current.hand.push(card);
                current.hasCalledUno = false;
                drawnTotal += 1;
                if (isCardPlayable(card, topCard, this.activeColor, 0, null, this.settings)) {
                    lastPlayable = card;
                    break;
                }
            }
            if (drawnTotal > 0) {
                this.callbacks.onEffect(this, {
                    type: 'card_drawn',
                    playerId: current.id,
                    count: drawnTotal,
                });
            }
            if (lastPlayable) {
                this.pendingDrawnPlay = { playerId: current.id, card: lastPlayable };
            }
            else {
                this.advanceTurn(1);
            }
            this.scheduleTurnTimer();
            this.callbacks.onStateChange(this);
            return { ok: true };
        }
        // Classic Draw 1 & Play/Pass
        const [card] = this.drawCardsInternal(1);
        if (!card) {
            this.advanceTurn(1);
            this.scheduleTurnTimer();
            this.callbacks.onStateChange(this);
            return { ok: true };
        }
        current.hand.push(card);
        current.hasCalledUno = false;
        this.callbacks.onEffect(this, { type: 'card_drawn', playerId: current.id, count: 1 });
        if (isCardPlayable(card, topCard, this.activeColor, 0, null, this.settings)) {
            this.pendingDrawnPlay = { playerId: current.id, card };
        }
        else {
            this.advanceTurn(1);
        }
        this.scheduleTurnTimer();
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    playDrawnCard(playerId, play, chosenColor) {
        if (this.phase !== 'playing' || !this.pendingDrawnPlay || this.pendingDrawnPlay.playerId !== playerId) {
            return { ok: false, error: 'No drawn card choice pending.' };
        }
        const card = this.pendingDrawnPlay.card;
        this.pendingDrawnPlay = null;
        if (!play) {
            this.advanceTurn(1);
            this.scheduleTurnTimer();
            this.callbacks.onStateChange(this);
            return { ok: true };
        }
        return this.playCard(playerId, card.id, chosenColor, false);
    }
    callUno(playerId) {
        if (this.phase !== 'playing')
            return;
        const player = this.players.find((p) => p.id === playerId);
        if (!player)
            return;
        if (player.hand.length <= 2) {
            player.hasCalledUno = true;
            if (this.unoVulnerablePlayerId === player.id) {
                this.unoVulnerablePlayerId = null;
            }
            this.callbacks.onEffect(this, { type: 'uno_called', playerId: player.id });
            this.callbacks.onStateChange(this);
        }
    }
    catchUno(catcherId, targetPlayerId) {
        if (this.phase !== 'playing')
            return { ok: false, error: 'Game not active.' };
        if (!this.unoVulnerablePlayerId || this.unoVulnerablePlayerId !== targetPlayerId) {
            return { ok: false, error: 'Player is not catchable right now.' };
        }
        if (catcherId === targetPlayerId) {
            return { ok: false, error: 'Cannot catch yourself.' };
        }
        const offender = this.players.find((p) => p.id === targetPlayerId);
        if (!offender)
            return { ok: false, error: 'Player not found.' };
        this.unoVulnerablePlayerId = null;
        const penalty = this.drawCardsInternal(2);
        offender.hand.push(...penalty);
        offender.hasCalledUno = false;
        this.callbacks.onEffect(this, {
            type: 'uno_caught',
            targetPlayerId: offender.id,
            byPlayerId: catcherId,
        });
        this.callbacks.onStateChange(this);
        return { ok: true };
    }
    finishGameWithWinner(winningPlayer) {
        this.clearTimers();
        this.phase = 'post_game';
        this.pendingChallenge = null;
        this.pendingDrawnPlay = null;
        this.pendingSwapChoice = null;
        this.unoVulnerablePlayerId = null;
        this.turnExpiresAt = null;
        this.matchExpiresAt = null;
        const is2v2 = this.settings.mode === '2v2';
        const winningTeam = is2v2 ? winningPlayer.teamIndex : undefined;
        const winnerIds = is2v2
            ? this.players.filter((p) => p.teamIndex === winningTeam).map((p) => p.id)
            : [winningPlayer.id];
        for (const p of this.players) {
            if (winnerIds.includes(p.id))
                p.roundsWon += 1;
        }
        const scores = this.players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            avatar: p.avatar,
            avatarColor: p.avatarColor,
            teamIndex: p.teamIndex,
            handPoints: calculateHandPoints(p.hand),
            cardsRemaining: p.hand.length,
            roundsWon: p.roundsWon,
            isWinner: winnerIds.includes(p.id),
        }))
            .sort((a, b) => (a.isWinner === b.isWinner ? a.handPoints - b.handPoints : a.isWinner ? -1 : 1));
        this.winner = {
            winnerIds,
            winningTeam,
            reason: 'empty_hand',
            scores,
        };
        this.callbacks.onEffect(this, { type: 'game_over', winner: this.winner });
        this.callbacks.onStateChange(this);
    }
    endGameByTimeOrForfeit() {
        this.clearTimers();
        this.phase = 'post_game';
        this.turnExpiresAt = null;
        this.matchExpiresAt = null;
        const is2v2 = this.settings.mode === '2v2';
        let winnerIds = [];
        let winningTeam = undefined;
        if (is2v2 && this.players.length === 4) {
            const team0Pts = this.players
                .filter((p) => p.teamIndex === 0)
                .reduce((s, p) => s + calculateHandPoints(p.hand), 0);
            const team1Pts = this.players
                .filter((p) => p.teamIndex === 1)
                .reduce((s, p) => s + calculateHandPoints(p.hand), 0);
            winningTeam = team0Pts <= team1Pts ? 0 : 1;
            winnerIds = this.players.filter((p) => p.teamIndex === winningTeam).map((p) => p.id);
        }
        else if (this.players.length > 0) {
            const sorted = [...this.players].sort((a, b) => calculateHandPoints(a.hand) - calculateHandPoints(b.hand));
            const bestPts = calculateHandPoints(sorted[0].hand);
            winnerIds = sorted.filter((p) => calculateHandPoints(p.hand) === bestPts).map((p) => p.id);
        }
        for (const p of this.players) {
            if (winnerIds.includes(p.id))
                p.roundsWon += 1;
        }
        const scores = this.players
            .map((p) => ({
            playerId: p.id,
            name: p.name,
            avatar: p.avatar,
            avatarColor: p.avatarColor,
            teamIndex: p.teamIndex,
            handPoints: calculateHandPoints(p.hand),
            cardsRemaining: p.hand.length,
            roundsWon: p.roundsWon,
            isWinner: winnerIds.includes(p.id),
        }))
            .sort((a, b) => a.handPoints - b.handPoints);
        this.winner = {
            winnerIds,
            winningTeam,
            reason: 'time_up',
            scores,
        };
        this.callbacks.onEffect(this, { type: 'game_over', winner: this.winner });
        this.callbacks.onStateChange(this);
    }
    getStateForPlayer(playerId) {
        const me = this.players.find((p) => p.id === playerId);
        const is2v2 = this.settings.mode === '2v2';
        const teammate = is2v2 && me
            ? this.players.find((p) => p.teamIndex === me.teamIndex && p.id !== me.id) || null
            : null;
        const publicPlayers = this.players.map((p) => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            avatarColor: p.avatarColor,
            seatIndex: p.seatIndex,
            teamIndex: p.teamIndex,
            cardCount: p.hand.length,
            hasCalledUno: p.hasCalledUno,
            connected: p.connected,
            isHost: p.isHost,
            roundsWon: p.roundsWon,
        }));
        return {
            roomCode: this.roomCode,
            phase: this.phase,
            settings: this.settings,
            players: publicPlayers,
            myId: playerId,
            hand: me ? me.hand : [],
            teammateHand: teammate ? teammate.hand : null,
            teammateId: teammate ? teammate.id : null,
            currentTurnPlayerId: this.phase === 'playing' && this.players[this.currentTurnIndex]
                ? this.players[this.currentTurnIndex].id
                : null,
            direction: this.direction,
            activeColor: this.activeColor,
            discardPile: this.discardPile.slice(-8),
            drawPileCount: this.drawPile.length,
            pendingDrawStack: this.pendingDrawStack,
            pendingDrawType: this.pendingDrawType,
            pendingChallenge: this.pendingChallenge
                ? {
                    challengerId: this.pendingChallenge.challengerId,
                    offenderId: this.pendingChallenge.offenderId,
                    drawCount: this.pendingChallenge.drawCount,
                }
                : null,
            pendingDrawnPlay: this.pendingDrawnPlay && this.pendingDrawnPlay.playerId === playerId
                ? this.pendingDrawnPlay.card
                : null,
            pendingSwapChoice: this.pendingSwapChoice === playerId,
            unoVulnerablePlayerId: this.unoVulnerablePlayerId,
            countdownEndsAt: this.countdownEndsAt,
            shuffleEndsAt: this.shuffleEndsAt,
            dealingEndsAt: this.dealingEndsAt,
            turnExpiresAt: this.turnExpiresAt,
            matchExpiresAt: this.matchExpiresAt,
            winner: this.winner,
        };
    }
}
