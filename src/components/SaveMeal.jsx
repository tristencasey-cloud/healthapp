import { useRef, useState } from 'react';
import { showToast } from './Toast';

// Turns some of the day's foods into a meal that can be logged again in one tap
export default function SaveMeal({ foods, onSave, isNameTaken }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [unchecked, setUnchecked] = useState([]);
  const savingRef = useRef(false);

  const picked = foods.filter((food) => !unchecked.includes(food.id));

  function close() {
    setOpen(false);
    setName('');
    setUnchecked([]);
  }

  function toggle(id) {
    setUnchecked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  async function save() {
    if (savingRef.current) return;
    const mealName = name.trim();
    if (isNameTaken(mealName)) {
      showToast('You already have a meal with that name', 'error');
      return;
    }
    savingRef.current = true;
    try {
      await onSave({ name: mealName, foods: picked });
      showToast('Meal saved to Library');
      close();
    } catch {
      showToast("Couldn't save", 'error');
    }
    savingRef.current = false;
  }

  if (!open) {
    return (
      <button className="btn-secondary" onClick={() => setOpen(true)}>
        Save as meal
      </button>
    );
  }

  return (
    <div className="form-card">
      <h3>Save as meal</h3>
      <input
        type="text"
        className="meal-name-input"
        placeholder="Meal name (e.g. Usual breakfast)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {foods.map((food) => (
        <label key={food.id} className="template-exercise-row meal-pick-row">
          <span className="custom-checkbox">
            <input
              type="checkbox"
              checked={!unchecked.includes(food.id)}
              onChange={() => toggle(food.id)}
            />
            <span className="custom-checkbox-box" />
          </span>
          <span className="template-exercise-info">
            <span className="template-exercise-name">{food.name}</span>
            <span className="template-exercise-detail">{food.calories} cal</span>
          </span>
        </label>
      ))}
      <div className="btn-row">
        <button
          className="btn-primary"
          onClick={save}
          disabled={!name.trim() || picked.length === 0}
        >
          Save meal
        </button>
        <button className="btn-secondary" onClick={close}>
          Cancel
        </button>
      </div>
    </div>
  );
}
