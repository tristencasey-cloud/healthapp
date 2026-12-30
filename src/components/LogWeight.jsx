import { useState } from 'react';
import { saveWeight } from '../db';
import { refreshAutoGoals } from '../utils/goals';
import { localDateStr } from '../utils/helpers';
import { showToast } from './Toast';

// Quick weigh-in for today. Other days are in Settings, under Body.
export default function LogWeight({ loggedToday, onSaved }) {
  const [text, setText] = useState('');
  const weight = parseFloat(text);

  async function save() {
    if (!(weight > 0)) return;
    await saveWeight(localDateStr(), weight);
    await refreshAutoGoals();
    setText('');
    showToast('Saved');
    onSaved();
  }

  return (
    <div className="log-weight">
      <input
        type="text"
        inputMode="decimal"
        placeholder={loggedToday ? "Change today's weight" : "Today's weight"}
        aria-label="Today's weight in pounds"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ''))}
        onKeyDown={(e) => e.key === 'Enter' && save()}
      />
      <button className="btn-primary" onClick={save} disabled={!(weight > 0)}>
        Log
      </button>
    </div>
  );
}
