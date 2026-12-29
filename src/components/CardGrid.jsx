import { useSettings } from '../settings';
import { availableCards } from '../utils/features';
import { resolveLayout } from '../utils/layout';

// The cards on Overview or Progress, in the order and sizes the user picked.
// Everything in cardProps is passed on to every card.
export default function CardGrid({ page, cards, cardProps }) {
  const { settings } = useSettings();
  const { shown } = resolveLayout(settings.layouts[page], availableCards(cards, settings));

  return (
    <div className="card-grid">
      {shown.map(({ card: { id, Component }, size }, i) => (
        <div key={id} className={`grid-cell ${size}`} data-card={id} style={{ '--i': i }}>
          <Component {...cardProps} size={size} />
        </div>
      ))}
    </div>
  );
}
