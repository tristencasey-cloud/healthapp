// A page's saved layout is { cards: [{ id, size }], hidden: [id] }. Cards in
// neither list are new since it was saved, so they go at the end.
export function resolveLayout(saved, cards) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const savedCards = saved?.cards || [];
  const savedHidden = saved?.hidden || [];
  const placed = new Set([...savedCards.map((entry) => entry.id), ...savedHidden]);

  const shown = savedCards
    .filter((entry) => byId.has(entry.id))
    .map((entry) => {
      const card = byId.get(entry.id);
      return { card, size: card.fullOnly ? 'full' : entry.size };
    });
  const isNew = (card) => !placed.has(card.id);
  shown.push(
    ...cards
      .filter((card) => isNew(card) && !card.optional)
      .map((card) => ({ card, size: card.size || 'full' }))
  );
  const visible = new Set(shown.map(({ card }) => card.id));
  return { shown, hidden: cards.filter((card) => !visible.has(card.id)) };
}

// Cards that aren't available right now (Diet cards while the app is set to
// Fitness) keep their place, so they're where you left them later. cards is
// every card the page can have, available is the ones on offer, and shown is
// [{ id, size }].
export function saveableLayout(saved, cards, available, shown) {
  const onOffer = new Set(available.map((card) => card.id));
  const visible = new Set(shown.map((entry) => entry.id));
  const before =
    saved?.cards ||
    cards
      .filter((card) => !card.optional && !card.optionalIn)
      .map((card) => ({ id: card.id, size: card.size || 'full' }));

  const queue = [...shown];
  const merged = before.flatMap((entry) => {
    if (!onOffer.has(entry.id)) return [entry];
    return queue.length > 0 ? [queue.shift()] : [];
  });
  return {
    cards: [...merged, ...queue],
    hidden: [
      // Optional cards are hidden anyway unless they've been added
      ...available.filter((card) => !visible.has(card.id) && !card.optional).map(({ id }) => id),
      ...(saved?.hidden || []).filter((id) => !onOffer.has(id)),
    ],
  };
}
