import { useState } from 'react';
import { useSettings } from '../settings';
import { MUSCLES, muscleLabel, musclesFor } from '../utils/muscles';

const names = (keys) => keys.map(muscleLabel).join(', ');

// What an exercise works, with a way to fix it. A fix applies to all of history,
// since muscles are looked up by name and never saved with the workout.
export default function MuscleEditor({ exercise }) {
  const { settings, updateSettings } = useSettings();
  const fixes = settings.exerciseMuscles;
  const guess = musclesFor(exercise.name);
  const [editing, setEditing] = useState(!exercise.muscles);
  const { main, helpers } = exercise.muscles || { main: [], helpers: [] };

  const save = (next) => updateSettings({ exerciseMuscles: { ...fixes, [exercise.key]: next } });

  // Off, then main, then helper, then off
  function cycle(key) {
    if (main.includes(key)) {
      save({ main: main.filter((k) => k !== key), helpers: [...helpers, key] });
    } else if (helpers.includes(key)) {
      save({ main, helpers: helpers.filter((k) => k !== key) });
    } else save({ main: [...main, key], helpers });
  }

  function useGuess() {
    const { [exercise.key]: _fix, ...others } = fixes;
    updateSettings({ exerciseMuscles: others });
  }

  return (
    <div className="muscle-editor">
      <div className="muscle-editor-summary">
        <span>
          {main.length > 0 ? (
            <>
              <strong>{names(main)}</strong>
              {helpers.length > 0 && ` with help from ${names(helpers).toLowerCase()}`}
            </>
          ) : (
            'Pick the muscles this works, so it counts on the body map.'
          )}
        </span>
        <button className="text-btn" onClick={() => setEditing(!editing)}>
          {editing ? 'Done' : 'Change'}
        </button>
      </div>
      {editing && (
        <>
          <div className="muscle-options">
            {MUSCLES.map(({ key, label }) => {
              const role = main.includes(key) ? 'main' : helpers.includes(key) ? 'helper' : '';
              return (
                <button key={key} className={`muscle-option ${role}`} onClick={() => cycle(key)}>
                  {label}
                  {role === 'helper' && <span className="muscle-half"> ½</span>}
                </button>
              );
            })}
          </div>
          <p className="card-footnote">
            Tap once for a main muscle, again for a helper (half a set), again to clear.
          </p>
          {fixes[exercise.key] && guess && (
            <button className="text-btn" onClick={useGuess}>
              Go back to {names(guess.main).toLowerCase()}
            </button>
          )}
        </>
      )}
    </div>
  );
}
