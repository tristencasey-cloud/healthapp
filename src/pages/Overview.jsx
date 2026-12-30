import { useState } from 'react';
import CardGrid from '../components/CardGrid';
import LayoutEditor from '../components/LayoutEditor';
import PageTitle from '../components/PageTitle';
import { OVERVIEW_CARDS } from '../components/cards/overviewCards';
import { getGoals } from '../storage';
import { useHistory } from '../useHistory';
import { formatDate, localDateStr } from '../utils/helpers';

export default function Overview({ onOpen, onGoToTab }) {
  const [saves, setSaves] = useState(0);
  const history = useHistory(saves);
  const [editing, setEditing] = useState(false);
  return (
    <div className="page overview-page">
      <PageTitle
        title="Today"
        subtitle={formatDate(localDateStr())}
        editing={editing}
        onToggle={() => setEditing(!editing)}
      />
      {editing && <LayoutEditor page="overview" cards={OVERVIEW_CARDS} />}
      {history && !editing && (
        <CardGrid
          page="overview"
          cards={OVERVIEW_CARDS}
          cardProps={{
            history,
            goals: getGoals(),
            range: '4w',
            onOpen,
            onGoToTab,
            onSaved: () => setSaves(saves + 1),
          }}
        />
      )}
    </div>
  );
}
