import CardGrid from '../components/CardGrid';
import { OVERVIEW_CARDS } from '../components/cards/overviewCards';
import { getGoals } from '../storage';
import { useHistory } from '../useHistory';
import { formatDate, localDateStr } from '../utils/helpers';

export default function Overview({ onOpen, onGoToTab }) {
  const history = useHistory();
  return (
    <div className="page overview-page">
      <h1 className="page-title">Today</h1>
      <p className="page-subtitle">{formatDate(localDateStr())}</p>
      {history && (
        <CardGrid
          page="overview"
          cards={OVERVIEW_CARDS}
          cardProps={{ history, goals: getGoals(), range: '4w', onOpen, onGoToTab }}
        />
      )}
    </div>
  );
}
