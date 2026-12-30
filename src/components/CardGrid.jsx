import { useSettings } from '../settings';
import { availableCards } from '../utils/features';
import { resolveLayout } from '../utils/layout';

// Half cards with nothing beside them stretch, so there's never a hole
function findLoners(shown) {
  const loners = new Set();
  let waiting = null;
  shown.forEach(({ card, size }) => {
    if (size === 'half') waiting = waiting ? null : card.id;
    else {
      if (waiting) loners.add(waiting);
      waiting = null;
    }
  });
  if (waiting) loners.add(waiting);
  return loners;
}

// The cards on Overview or Progress, in the order and sizes the user picked.
// Everything in cardProps is passed on to every card. opens is true when a half card
// has a full version to open, or the page to open instead.
export default function CardGrid({ page, cards, cardProps }) {
  const { settings } = useSettings();
  const { shown } = resolveLayout(settings.layouts[page], availableCards(cards, settings));
  const loners = findLoners(shown);

  if (shown.length === 0) {
    return <div className="empty-state">No cards here. Tap Edit to add some.</div>;
  }
  return (
    <div className="card-grid">
      {shown.map(({ card: { id, title, opens, Component }, size }, i) => (
        <div
          key={id}
          className={`grid-cell ${loners.has(id) ? 'full' : size}`}
          data-card={id}
          style={{ '--i': Math.min(i, 5) }}
        >
          <Component {...cardProps} size={size} />
          {opens && size === 'half' && (
            <button
              className="cell-open"
              aria-label={`Open ${title}`}
              onClick={() =>
                cardProps.onOpen(
                  opens === true ? { type: 'card', id, range: cardProps.range } : opens
                )
              }
            />
          )}
        </div>
      ))}
    </div>
  );
}
