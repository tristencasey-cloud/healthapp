import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import Pills from '../components/Pills';
import { findCard } from '../components/cards/progressCards';
import { getGoals } from '../storage';
import { useHistory } from '../useHistory';
import { RANGES } from '../utils/ranges';

// The full version of a half-width card
export default function CardPage({ id, range: startRange = '3m', onOpen, onClose }) {
  const history = useHistory();
  const [range, setRange] = useState(startRange);
  const { title, noRange, Component } = findCard(id);
  return (
    <div className="page">
      <PageHeader title={title} onClose={onClose} />
      {!noRange && (
        <Pills options={RANGES} value={range} onChange={setRange} className="range-pills" />
      )}
      {history && (
        <Component history={history} goals={getGoals()} range={range} size="full" onOpen={onOpen} />
      )}
    </div>
  );
}
