export function isCardPlayable(card, topCard, activeColor, pendingDrawStack, pendingDrawType, settings) {
    if (pendingDrawStack > 0) {
        if (!settings.stacking)
            return false;
        if (pendingDrawType === 'draw2' && card.value === 'draw2')
            return true;
        if (pendingDrawType === 'wild4' && card.value === 'wild4')
            return true;
        return false;
    }
    if (card.color === 'wild')
        return true;
    if (card.color === activeColor)
        return true;
    if (card.value === topCard.value)
        return true;
    return false;
}
export function isJumpInMatch(card, topCard) {
    return card.color === topCard.color && card.value === topCard.value;
}
export function hasMatchingColor(hand, activeColor) {
    return hand.some((c) => c.color === activeColor);
}
export function getCardPoints(card) {
    if (card.value === 'wild' || card.value === 'wild4')
        return 50;
    if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2')
        return 20;
    return Number.parseInt(card.value, 10) || 0;
}
export function calculateHandPoints(hand) {
    return hand.reduce((sum, c) => sum + getCardPoints(c), 0);
}
