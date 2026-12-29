import { useRef, useState } from 'react';
import { CLAUDE_INSTRUCTIONS, parseMeal } from '../utils/mealPaste';
import { useSettings } from '../settings';
import { macroLine } from '../utils/stats';
import { showToast } from './Toast';

const FIELDS = [
  ['calories', 'Calories'],
  ['protein', 'Protein'],
  ['carbs', 'Carbs'],
  ['fat', 'Fat'],
];

const toInt = (value) => parseInt(value) || 0;

// Adds foods copied from the Claude app. Nothing is logged until it's been reviewed.
export default function PasteMeal({ onLog, isMealNameTaken }) {
  const { settings } = useSettings();
  const [step, setStep] = useState('closed'); // closed | paste | review
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [items, setItems] = useState([]);
  const [skipped, setSkipped] = useState([]);
  const [alsoSave, setAlsoSave] = useState(false);
  const [mealName, setMealName] = useState('');
  const [saving, setSaving] = useState(false);
  // State updates too late to stop a fast double tap
  const savingRef = useRef(false);

  function review(pasted) {
    const result = parseMeal(pasted);
    if (result.foods.length === 0) return false;
    // Values stay as text while editing so a field can be cleared
    setItems(
      result.foods.map((food, id) => ({
        id,
        name: food.name,
        ...Object.fromEntries(FIELDS.map(([key]) => [key, String(food[key])])),
      }))
    );
    setSkipped(result.skipped);
    setStep('review');
    return true;
  }

  async function pasteFromClipboard() {
    let pasted = '';
    try {
      pasted = await navigator.clipboard.readText();
    } catch {
      // Not allowed or not supported, so fall through to the text box
    }
    if (review(pasted)) return;
    setText('');
    setProblem(pasted.trim() ? "Couldn't find any foods in what you copied." : '');
    setStep('paste');
  }

  function readText() {
    if (!review(text)) setProblem("Couldn't find any foods in that text.");
  }

  async function copyInstructions() {
    try {
      await navigator.clipboard.writeText(CLAUDE_INSTRUCTIONS);
      showToast('Instructions copied');
    } catch {
      showToast("Couldn't copy", 'error');
    }
  }

  function close() {
    setStep('closed');
    setText('');
    setProblem('');
    setItems([]);
    setSkipped([]);
    setAlsoSave(false);
    setMealName('');
  }

  const updateItem = (id, changes) =>
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...changes } : item)));

  function removeItem(id) {
    if (items.length === 1) close();
    else setItems(items.filter((item) => item.id !== id));
  }

  async function logItems() {
    if (savingRef.current) return;
    if (items.some((item) => !item.name.trim())) {
      showToast('Every food needs a name', 'error');
      return;
    }
    const name = mealName.trim();
    if (alsoSave && !name) {
      showToast('Give the meal a name', 'error');
      return;
    }
    if (alsoSave && isMealNameTaken(name)) {
      showToast('You already have a meal with that name', 'error');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const foods = items.map((item) => ({
        name: item.name.trim(),
        ...Object.fromEntries(FIELDS.map(([key]) => [key, toInt(item[key])])),
        source: 'claude',
      }));
      await onLog(foods, alsoSave ? { name, foods } : null);
      close();
    } catch {
      showToast("Couldn't save", 'error');
    }
    savingRef.current = false;
    setSaving(false);
  }

  if (step === 'closed') {
    return (
      <button className="btn-secondary" onClick={pasteFromClipboard}>
        Paste from Claude
      </button>
    );
  }

  if (step === 'paste') {
    return (
      <div className="form-card">
        <h3>Paste from Claude</h3>
        {problem && <p className="paste-meal-problem">{problem}</p>}
        <textarea
          className="paste-meal-text"
          rows={5}
          placeholder="Paste Claude's answer here"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="btn-row">
          <button className="btn-primary" onClick={readText} disabled={!text.trim()}>
            Review
          </button>
          <button className="btn-secondary" onClick={close}>
            Cancel
          </button>
        </div>
        <div className="paste-meal-setup">
          <p className="text-muted">
            First time? Make a Project in the Claude app and paste these in as its instructions.
            Then send it a photo of your food and copy the answer.
          </p>
          <button className="btn-secondary" onClick={copyInstructions}>
            Copy instructions
          </button>
        </div>
      </div>
    );
  }

  const total = (key) => items.reduce((sum, item) => sum + toInt(item[key]), 0);

  return (
    <div className="form-card">
      <h3>Review meal</h3>
      <p className="text-muted">
        {macroLine(Object.fromEntries(FIELDS.map(([key]) => [key, total(key)])), settings)}
      </p>
      {skipped.length > 0 && (
        <p className="paste-meal-problem">Couldn&apos;t read: {skipped.join(', ')}</p>
      )}
      {items.map((item) => (
        <div key={item.id} className="paste-meal-item">
          <div className="paste-meal-name">
            <div className="edit-field">
              <span className="edit-field-label">Food</span>
              <input
                type="text"
                value={item.name}
                onChange={(e) => updateItem(item.id, { name: e.target.value })}
              />
            </div>
            <button
              className="btn-delete"
              onClick={() => removeItem(item.id)}
              aria-label={`Remove ${item.name}`}
            >
              ×
            </button>
          </div>
          <div className="paste-meal-macros">
            {FIELDS.filter(([key]) => !settings.hiddenNutrients.includes(key)).map(
              ([key, label]) => (
                <label key={key} className="edit-field">
                  <span className="edit-field-label">{label}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={item[key]}
                    onChange={(e) =>
                      updateItem(item.id, { [key]: e.target.value.replace(/\D/g, '') })
                    }
                  />
                </label>
              )
            )}
          </div>
        </div>
      ))}
      <label className="meal-pick-row meal-also-save">
        <span className="custom-checkbox">
          <input
            type="checkbox"
            checked={alsoSave}
            onChange={(e) => setAlsoSave(e.target.checked)}
          />
          <span className="custom-checkbox-box" />
        </span>
        Save as a meal too
      </label>
      {alsoSave && (
        <input
          type="text"
          className="meal-name-input"
          placeholder="Meal name (e.g. Usual breakfast)"
          value={mealName}
          onChange={(e) => setMealName(e.target.value)}
        />
      )}
      <div className="btn-row">
        <button className="btn-primary" onClick={logItems} disabled={saving}>
          {items.length === 1 ? 'Log food' : `Log ${items.length} foods`}
        </button>
        <button className="btn-secondary" onClick={close} disabled={saving}>
          Cancel
        </button>
      </div>
    </div>
  );
}
