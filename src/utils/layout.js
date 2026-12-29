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

// Keeps the entries for cards that aren't available right now (Diet cards while
// the app is set to Fitness), so they're where you left them later.
export function saveableLayout(saved, cards, shown) {
  const available = new Set(cards.map((card) => card.id));
  const visible = new Set(shown.map((entry) => entry.id));
  return {
    cards: [...shown, ...(saved?.cards || []).filter((entry) => !available.has(entry.id))],
    hidden: [
      ...cards.filter((card) => !visible.has(card.id)).map((card) => card.id),
      ...(saved?.hidden || []).filter((id) => !available.has(id)),
    ],
  };
}
