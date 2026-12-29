import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '../components/icons';
import { showToast } from '../components/Toast';
import ProgressBar from '../components/ProgressBar';
import PasteMeal from '../components/PasteMeal';
import SaveMeal from '../components/SaveMeal';
import {
  getFoodLogsByDate,
  getAllFoodLibrary,
  getWaterLog,
  addWaterOz,
  getAllFoodLogs,
  addFoodLog,
  addFoodLogs,
  addToFoodLibrary,
  deleteFoodLibraryItem,
  getAllMeals,
  saveMeal,
  deleteMeal,
  deleteFoodLog,
  updateFoodLog,
} from '../db';
import { getGoals, saveGoals } from '../storage';
import { localDateStr, formatDateFull } from '../utils/helpers';
import { searchFoods, fetchMeasures } from '../utils/usda';

const sumOf = (foods, key) => foods.reduce((sum, food) => sum + (food[key] || 0), 0);

const isSameFood = (a, b) => a.name.trim().toLowerCase() === b.trim().toLowerCase();

// A packaged food in the results, by the serving on its label
function LabelServing({ serving }) {
  return (
    <>
      <span className="log-details">
        {serving.calories} cal · P:{serving.protein}g C:{serving.carbs}g F:{serving.fat}g
      </span>
      <span className="search-serving">{serving.label}</span>
    </>
  );
}

export default function Diet() {
  const [date, setDate] = useState(localDateStr());
  const [foods, setFoods] = useState([]);
  const [goals, setGoals] = useState(getGoals());
  const [view, setView] = useState('log');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searched, setSearched] = useState(false);
  const [searchType, setSearchType] = useState('basic'); // basic | packaged
  const [recentFoods, setRecentFoods] = useState([]);
  const [manualName, setManualName] = useState('');
  const [manualCals, setManualCals] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualServings, setManualServings] = useState('1');
  const [manualUnit, setManualUnit] = useState('');
  const [library, setLibrary] = useState([]);
  const [meals, setMeals] = useState([]);
  const [selectedFood, setSelectedFood] = useState(null);
  const [servingQty, setServingQty] = useState('1');
  const [servingUnitIdx, setServingUnitIdx] = useState(0);
  const [loadingMeasures, setLoadingMeasures] = useState(false);
  const [waterOz, setWaterOz] = useState(0);
  const [customWater, setCustomWater] = useState('');
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [editFoodData, setEditFoodData] = useState({});
  const searchInputRef = useRef(null);
  // Latest date / search on screen, so slow responses for an old one get ignored
  const dateRef = useRef(date);
  const searchIdRef = useRef(0);
  const loggingMealRef = useRef(false);

  useEffect(() => {
    dateRef.current = date;
    setEditingFoodId(null);
    loadFoods(date);
    loadLibrary();
    loadMeals();
    loadRecentFoods();
    loadWaterLog(date);
  }, [date]);

  async function loadFoods(d) {
    const f = await getFoodLogsByDate(d);
    if (dateRef.current !== d) return;
    setFoods(f);
    setGoals(getGoals());
  }

  async function loadLibrary() {
    const lib = await getAllFoodLibrary();
    setLibrary(lib);
  }

  async function loadMeals() {
    setMeals(await getAllMeals());
  }

  async function loadWaterLog(d) {
    const log = await getWaterLog(d);
    if (dateRef.current === d) setWaterOz(log?.oz || 0);
  }

  async function addWater(oz) {
    if (!oz) return;
    const total = await addWaterOz(date, oz);
    if (dateRef.current === date) setWaterOz(total);
  }

  function updateWaterGoal(val) {
    const updated = {
      ...goals,
      waterGoal: parseInt(val) || 0,
    };
    setGoals(updated);
    saveGoals(updated);
  }

  async function loadRecentFoods() {
    const all = await getAllFoodLogs();
    const seen = new Set();
    const recent = all
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .filter((f) => {
        const key = f.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
    setRecentFoods(recent);
  }

  function handleDateNav(dir) {
    const d = new Date(date + 'T12:00:00');
    d.setDate(d.getDate() + dir);
    const next = localDateStr(d);
    if (!(next > localDateStr())) {
      setDate(next);
    }
  }

  async function searchFood(type = searchType) {
    const query = searchQuery.trim();
    if (!query) return;
    const id = ++searchIdRef.current;
    setSearching(true);
    setSelectedFood(null);
    setSearchResults([]);
    setSearchError('');
    try {
      const results = await searchFoods(query, type);
      if (id !== searchIdRef.current) return;
      setSearchResults(results);
      setSearched(true);
    } catch (err) {
      if (id !== searchIdRef.current) return;
      if (err.isRateLimit) setSearchError('Search limit reached. Wait a bit and try again.');
      else if (err.isBadKey) setSearchError('USDA rejected the API key.');
      else setSearchError('Search failed. Check your connection and try again.');
    }
    setSearching(false);
  }

  function changeSearchType(type) {
    if (type === searchType) return;
    const hadSearched = searched || searching || searchError;
    setSearchType(type);
    setSelectedFood(null);
    setSearchResults([]);
    setSearched(false);
    if (hadSearched) searchFood(type);
  }

  function resetSearch() {
    searchIdRef.current++;
    setSearching(false);
    setSearched(false);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError('');
  }

  function clearSearch() {
    resetSearch();
    searchInputRef.current?.focus();
  }

  async function selectSearchResult(food) {
    setSelectedFood(food);
    setServingQty('1');
    setServingUnitIdx(0);
    // Packaged foods come with the serving from their label
    if (food.measures.length > 1) {
      setLoadingMeasures(false);
      return;
    }
    setLoadingMeasures(true);
    const measures = await fetchMeasures(food.fdcId);
    // Skip if this food was closed or swapped for another one while loading
    setSelectedFood((cur) => (cur?.fdcId === food.fdcId ? { ...cur, measures } : cur));
    setLoadingMeasures(false);
    // With no household servings the unit is grams, and 1g is never what you want
    if (measures.length === 1) setServingQty((qty) => (qty === '1' ? '100' : qty));
  }

  // Nutrition for some amount of a food (USDA values are per 100g or 100ml)
  function scaleFood(food, measure, qty) {
    const mult = (qty * measure.grams) / 100;
    const isUnit = measure.label === 'g' || measure.label === 'ml';
    return {
      label: isUnit
        ? `${qty}${measure.label}`
        : qty === 1
          ? measure.label
          : `${qty} × ${measure.label}`,
      calories: Math.round(food.calories * mult),
      protein: Math.round(food.protein * mult),
      carbs: Math.round(food.carbs * mult),
      fat: Math.round(food.fat * mult),
    };
  }

  // Nutrition for the serving picked in the form
  function getServing() {
    const measure = selectedFood.measures[parseInt(servingUnitIdx)] || { label: 'g', grams: 1 };
    const qty = parseFloat(servingQty) || 1;
    return scaleFood(selectedFood, measure, qty);
  }

  async function logFood(entry) {
    await addFoodLog({ date, ...entry });
    await loadFoods(date);
    await loadRecentFoods();
    setView('log');
  }

  const isMealNameTaken = (name) => meals.some((meal) => isSameFood(meal, name));

  async function saveNewMeal(meal) {
    await saveMeal(meal);
    await loadMeals();
  }

  async function removeMeal(id) {
    await deleteMeal(id);
    await loadMeals();
  }

  // Logs several foods together, and saves them as a meal if one is passed
  async function logFoods(entries, meal = null) {
    await addFoodLogs(
      entries.map((entry) => ({ date, ...entry })),
      meal
    );
    await loadFoods(date);
    await loadRecentFoods();
    if (meal) await loadMeals();
  }

  async function logMeal(meal) {
    if (loggingMealRef.current) return;
    loggingMealRef.current = true;
    try {
      await logFoods(meal.foods.map((food) => ({ ...food, source: 'meal' })));
      showToast(`Logged ${meal.name}`);
      setView('log');
    } catch {
      showToast("Couldn't log that meal", 'error');
    }
    loggingMealRef.current = false;
  }

  async function logSelectedFood() {
    if (!selectedFood) return;
    const { label: _label, ...macros } = getServing();
    await logFood({ name: selectedFood.name, ...macros, source: 'api' });
    setSelectedFood(null);
    resetSearch();
  }

  // Library items log with one tap, so save the serving that was picked and put
  // it in the name.
  async function logAndSaveSelected() {
    if (!selectedFood) return;
    const { label, ...macros } = getServing();
    const name = `${selectedFood.name} (${label})`;
    if (!library.some((item) => isSameFood(item, name))) {
      await addToFoodLibrary({ name, ...macros });
      await loadLibrary();
    }
    await logSelectedFood();
  }

  // Per-serving values from the manual form, or null if there's no name
  function readManualFood() {
    const name = manualName.trim();
    if (!name) {
      showToast('Enter a food name', 'error');
      return null;
    }
    return {
      name,
      calories: parseFloat(manualCals) || 0,
      protein: parseFloat(manualProtein) || 0,
      carbs: parseFloat(manualCarbs) || 0,
      fat: parseFloat(manualFat) || 0,
    };
  }

  async function logManualFood() {
    const food = readManualFood();
    if (!food) return;
    const servings = parseFloat(manualServings) || 1;
    const unit = manualUnit.trim();
    await logFood({
      name: unit ? `${food.name} (${servings} ${unit})` : food.name,
      calories: Math.round(food.calories * servings),
      protein: Math.round(food.protein * servings),
      carbs: Math.round(food.carbs * servings),
      fat: Math.round(food.fat * servings),
      source: 'manual',
    });
    resetManualForm();
  }

  // Returns true if it was added, false if it was already there
  async function addManualToLibrary(food) {
    if (library.some((item) => isSameFood(item, food.name))) return false;
    await addToFoodLibrary(food);
    await loadLibrary();
    return true;
  }

  async function saveManualToLibrary() {
    const food = readManualFood();
    if (!food) return;
    if (await addManualToLibrary(food)) showToast('Saved to library');
    else showToast('Already in library', 'info');
  }

  async function logAndSaveManual() {
    const food = readManualFood();
    if (!food) return;
    await addManualToLibrary(food);
    await logManualFood();
  }

  function resetManualForm() {
    setManualName('');
    setManualCals('');
    setManualProtein('');
    setManualCarbs('');
    setManualFat('');
    setManualServings('1');
    setManualUnit('');
  }

  function logFromLibrary({ name, calories, protein, carbs, fat }) {
    return logFood({ name, calories, protein, carbs, fat, source: 'library' });
  }

  function logRecentFood({ name, calories, protein, carbs, fat, source }) {
    return logFood({ name, calories, protein, carbs, fat, source });
  }

  async function removeFromLibrary(id) {
    await deleteFoodLibraryItem(id);
    await loadLibrary();
  }

  async function removeFood(id) {
    await deleteFoodLog(id);
    await loadFoods(date);
    await loadRecentFoods();
    if (editingFoodId === id) {
      setEditingFoodId(null);
    }
  }

  function toggleFoodEdit(food) {
    if (editingFoodId === food.id) {
      setEditingFoodId(null);
      setEditFoodData({});
    } else {
      setEditingFoodId(food.id);
      setEditFoodData({
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
      });
    }
  }

  async function saveFoodEdit(food) {
    const updated = {
      ...food,
      name: editFoodData.name || food.name,
      calories: parseInt(editFoodData.calories) || 0,
      protein: parseInt(editFoodData.protein) || 0,
      carbs: parseInt(editFoodData.carbs) || 0,
      fat: parseInt(editFoodData.fat) || 0,
    };
    await updateFoodLog(updated);
    await loadFoods(date);
    await loadRecentFoods();
    setEditingFoodId(null);
    setEditFoodData({});
  }
  const totalCals = sumOf(foods, 'calories');
  const totalProtein = sumOf(foods, 'protein');
  const totalCarbs = sumOf(foods, 'carbs');
  const totalFat = sumOf(foods, 'fat');
  const isToday = date === localDateStr();

  return (
    <div className="page diet-page">
      <div className="date-nav">
        <button className="date-btn" onClick={() => handleDateNav(-1)}>
          ‹
        </button>
        <div className="date-display">
          <span className="date-label">{isToday ? 'Today' : formatDateFull(date)}</span>
        </div>
        <button className="date-btn" onClick={() => handleDateNav(1)}>
          ›
        </button>
      </div>
      <div
        className="card compact"
        style={{
          '--i': 0,
        }}
      >
        <ProgressBar
          label="Calories"
          current={totalCals}
          goal={goals.calories}
          unit="cal"
          color="var(--accent)"
        />
        <div className="macro-row">
          <span
            className="macro-pill"
            style={{
              color: 'var(--protein)',
            }}
          >
            P: {totalProtein}g
          </span>
          <span
            className="macro-pill"
            style={{
              color: 'var(--carbs)',
            }}
          >
            C: {totalCarbs}g
          </span>
          <span
            className="macro-pill"
            style={{
              color: 'var(--fat)',
            }}
          >
            F: {totalFat}g
          </span>
        </div>
      </div>
      <div className="tab-row diet-tabs">
        <button
          className={`tab-btn ${view === 'log' ? 'active' : ''}`}
          onClick={() => setView('log')}
        >
          Log
        </button>
        <button
          className={`tab-btn ${view === 'search' ? 'active' : ''}`}
          onClick={() => setView('search')}
        >
          Search
        </button>
        <button
          className={`tab-btn ${view === 'manual' ? 'active' : ''}`}
          onClick={() => setView('manual')}
        >
          Manual
        </button>
        <button
          className={`tab-btn ${view === 'library' ? 'active' : ''}`}
          onClick={() => setView('library')}
        >
          Library
        </button>
        <button
          className={`tab-btn ${view === 'water' ? 'active' : ''}`}
          onClick={() => setView('water')}
        >
          Water
        </button>
      </div>
      {view === 'log' && (
        <div className="section">
          <div className="log-actions">
            <PasteMeal onLog={logFoods} isMealNameTaken={isMealNameTaken} />
            {foods.length > 0 && (
              <SaveMeal
                key={date}
                foods={foods}
                onSave={saveNewMeal}
                isNameTaken={isMealNameTaken}
              />
            )}
          </div>
          {foods.length > 0 ? (
            <div className="log-list">
              {foods.map((f) => (
                <div key={f.id} className={`log-item${editingFoodId === f.id ? ' editing' : ''}`}>
                  <div
                    className="log-item-content"
                    style={{
                      cursor: 'pointer',
                    }}
                    onClick={() => toggleFoodEdit(f)}
                  >
                    <span className="log-exercise">
                      {editingFoodId === f.id ? editFoodData.name : f.name}
                    </span>
                    <span className="log-details">
                      {editingFoodId === f.id
                        ? `${editFoodData.calories} cal · P:${editFoodData.protein}g C:${editFoodData.carbs}g F:${editFoodData.fat}g`
                        : `${f.calories} cal · P:${f.protein}g C:${f.carbs}g F:${f.fat}g`}
                    </span>
                  </div>
                  {editingFoodId !== f.id && (
                    <button className="btn-delete" onClick={() => removeFood(f.id)}>
                      ×
                    </button>
                  )}
                  {editingFoodId === f.id && (
                    <div className="food-edit-panel">
                      <div className="edit-field">
                        <span className="edit-field-label">Name</span>
                        <input
                          type="text"
                          value={editFoodData.name}
                          onChange={(e) =>
                            setEditFoodData({
                              ...editFoodData,
                              name: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="macro-edit-grid">
                        <div className="edit-field">
                          <span className="edit-field-label">Calories</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editFoodData.calories === 0 ? '' : String(editFoodData.calories)}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEditFoodData({
                                ...editFoodData,
                                calories: parseInt(val) || 0,
                              });
                            }}
                          />
                        </div>
                        <div className="edit-field">
                          <span className="edit-field-label">Protein (g)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editFoodData.protein === 0 ? '' : String(editFoodData.protein)}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEditFoodData({
                                ...editFoodData,
                                protein: parseInt(val) || 0,
                              });
                            }}
                          />
                        </div>
                        <div className="edit-field">
                          <span className="edit-field-label">Carbs (g)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editFoodData.carbs === 0 ? '' : String(editFoodData.carbs)}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEditFoodData({
                                ...editFoodData,
                                carbs: parseInt(val) || 0,
                              });
                            }}
                          />
                        </div>
                        <div className="edit-field">
                          <span className="edit-field-label">Fat (g)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editFoodData.fat === 0 ? '' : String(editFoodData.fat)}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEditFoodData({
                                ...editFoodData,
                                fat: parseInt(val) || 0,
                              });
                            }}
                          />
                        </div>
                      </div>
                      <div className="lift-edit-actions">
                        <button className="btn-primary" onClick={() => saveFoodEdit(f)}>
                          Save
                        </button>
                        <button
                          className="btn-secondary"
                          onClick={() => {
                            setEditingFoodId(null);
                            setEditFoodData({});
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span>Nothing logged yet</span>
              <span className="empty-state-hint">Search, add or paste food to get started</span>
            </div>
          )}
        </div>
      )}
      {view === 'search' && (
        <div className="section">
          {recentFoods.length > 0 && !selectedFood && (
            <div className="recent-foods">
              {recentFoods.map((f, i) => (
                <button key={i} className="recent-food-chip" onClick={() => logRecentFood(f)}>
                  {f.name}
                </button>
              ))}
            </div>
          )}
          <div className="search-bar">
            <input
              ref={searchInputRef}
              type="text"
              placeholder={searchType === 'packaged' ? 'Search brands...' : 'Search foods...'}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearched(false);
              }}
              onKeyDown={(e) => e.key === 'Enter' && searchFood()}
            />
            {searchQuery && (
              <button className="btn-clear-search" onClick={clearSearch}>
                ×
              </button>
            )}
            <button className="btn-primary" onClick={() => searchFood()} disabled={searching}>
              Search
            </button>
          </div>
          <div className="progress-sort-pills search-types">
            <button
              className={`sort-pill ${searchType === 'basic' ? 'active' : ''}`}
              onClick={() => changeSearchType('basic')}
            >
              Basic foods
            </button>
            <button
              className={`sort-pill ${searchType === 'packaged' ? 'active' : ''}`}
              onClick={() => changeSearchType('packaged')}
            >
              Packaged
            </button>
          </div>
          {searchError && (
            <div
              className="empty-state"
              style={{
                color: 'var(--danger)',
              }}
            >
              {searchError}
            </div>
          )}
          {searching && (
            <div className="log-list">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="skeleton-item" />
              ))}
            </div>
          )}
          {selectedFood ? (
            <div className="form-card">
              <h3>{selectedFood.name}</h3>
              <p className="text-muted">
                Per 100{selectedFood.measures.at(-1).label === 'ml' ? 'ml' : 'g'}
              </p>
              <div className="macro-row">
                <span>{Math.round(selectedFood.calories)} cal</span>
                <span
                  style={{
                    color: 'var(--protein)',
                  }}
                >
                  P: {Math.round(selectedFood.protein)}g
                </span>
                <span
                  style={{
                    color: 'var(--carbs)',
                  }}
                >
                  C: {Math.round(selectedFood.carbs)}g
                </span>
                <span
                  style={{
                    color: 'var(--fat)',
                  }}
                >
                  F: {Math.round(selectedFood.fat)}g
                </span>
              </div>
              <div className="input-group">
                <label>Serving</label>
                <div className="serving-row">
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={servingQty}
                    onChange={(e) => setServingQty(e.target.value)}
                  />
                  <select
                    value={servingUnitIdx}
                    onChange={(e) => setServingUnitIdx(e.target.value)}
                    disabled={loadingMeasures}
                  >
                    {loadingMeasures ? (
                      <option>Loading…</option>
                    ) : (
                      selectedFood.measures.map((m, i) => (
                        <option key={i} value={i}>
                          {m.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                {(() => {
                  const serving = getServing();
                  return (
                    <p
                      className="text-muted"
                      style={{
                        fontSize: 13,
                        marginTop: 6,
                      }}
                    >
                      → {serving.calories} cal · P:
                      {serving.protein}g · C:
                      {serving.carbs}g · F:
                      {serving.fat}g
                    </p>
                  );
                })()}
              </div>
              <div className="btn-row">
                <button className="btn-primary" onClick={logAndSaveSelected}>
                  {'Log & Save'}
                </button>
                <button className="btn-secondary" onClick={logSelectedFood}>
                  Just Log
                </button>
                <button className="btn-secondary" onClick={() => setSelectedFood(null)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : searchResults.length > 0 ? (
            <div
              className="log-list"
              onScroll={() => {
                return searchInputRef.current?.blur();
              }}
            >
              {searchResults.map((r, i) => (
                <div key={i} className="log-item clickable" onClick={() => selectSearchResult(r)}>
                  <div className="log-item-content">
                    <span className="log-exercise">{r.name}</span>
                    {r.measures.length > 1 ? (
                      <LabelServing serving={scaleFood(r, r.measures[0], 1)} />
                    ) : (
                      <span className="log-details">
                        {Math.round(r.calories)} cal/100g · P:{Math.round(r.protein)}g C:
                        {Math.round(r.carbs)}g F:{Math.round(r.fat)}g
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            !searching &&
            !searchError &&
            searched && (
              <div className="empty-state">
                <span>No results found</span>
                <span className="empty-state-hint">
                  {searchType === 'basic'
                    ? 'For brand-name food, tap Packaged'
                    : 'Check the spelling, or add it on the Manual tab'}
                </span>
              </div>
            )
          )}
        </div>
      )}
      {view === 'manual' && (
        <div className="section">
          <div className="form-card">
            <input
              type="text"
              placeholder="Food name"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
            />
            <div className="form-row">
              <input
                type="number"
                placeholder="Calories"
                value={manualCals}
                onChange={(e) => setManualCals(e.target.value)}
              />
              <input
                type="number"
                placeholder="Protein (g)"
                value={manualProtein}
                onChange={(e) => setManualProtein(e.target.value)}
              />
            </div>
            <div className="form-row">
              <input
                type="number"
                placeholder="Carbs (g)"
                value={manualCarbs}
                onChange={(e) => setManualCarbs(e.target.value)}
              />
              <input
                type="number"
                placeholder="Fat (g)"
                value={manualFat}
                onChange={(e) => setManualFat(e.target.value)}
              />
            </div>
            <div className="form-row">
              <div
                className="input-group"
                style={{
                  flex: 1,
                }}
              >
                <label>Servings</label>
                <input
                  type="number"
                  step="0.5"
                  value={manualServings}
                  onChange={(e) => setManualServings(e.target.value)}
                />
              </div>
              <div
                className="input-group"
                style={{
                  flex: 1,
                }}
              >
                <label>Unit (optional)</label>
                <input
                  type="text"
                  placeholder="scoop, slice…"
                  value={manualUnit}
                  onChange={(e) => setManualUnit(e.target.value)}
                />
              </div>
            </div>
            <div className="btn-row">
              <button className="btn-primary" onClick={logAndSaveManual}>
                {'Log & Save'}
              </button>
              <button className="btn-secondary" onClick={logManualFood}>
                Just Log
              </button>
              <button className="btn-secondary" onClick={saveManualToLibrary}>
                Save Only
              </button>
            </div>
          </div>
        </div>
      )}
      {view === 'water' && (
        <div className="section">
          <div className="form-card">
            <div className="input-group">
              <label>Daily Goal</label>
              <div className="serving-row">
                <input
                  type="text"
                  inputMode="numeric"
                  value={goals.waterGoal === 0 ? '' : String(goals.waterGoal)}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    updateWaterGoal(val || '0');
                  }}
                  style={{
                    width: 80,
                  }}
                />
                <span
                  style={{
                    alignSelf: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 14,
                  }}
                >
                  oz / day
                </span>
              </div>
            </div>
          </div>
          <div
            className={`card ${waterOz >= goals.waterGoal && goals.waterGoal > 0 ? 'goal-met' : ''}`}
            style={{
              '--i': 0,
            }}
          >
            <ProgressBar
              label="Water"
              current={waterOz}
              goal={goals.waterGoal}
              unit="oz"
              color="var(--water)"
              clampAtGoal
            />
            {waterOz >= goals.waterGoal && goals.waterGoal > 0 && (
              <div className="goal-badge">
                <CheckIcon size={12} /> Goal hit!
              </div>
            )}
          </div>
          <div className="water-quick-add">
            {[8, 12, 16, 20].map((oz) => (
              <button key={oz} className="water-quick-btn" onClick={() => addWater(oz)}>
                +{oz} oz
              </button>
            ))}
          </div>
          <div className="form-card">
            <div className="input-group">
              <label>Custom Amount</label>
              <div className="serving-row">
                <input
                  type="number"
                  placeholder="oz"
                  value={customWater}
                  onChange={(e) => setCustomWater(e.target.value)}
                />
                <button
                  className="btn-primary"
                  onClick={() => {
                    addWater(parseFloat(customWater) || 0);
                    setCustomWater('');
                  }}
                  disabled={!customWater || parseFloat(customWater) <= 0}
                >
                  Add
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    addWater(-(parseFloat(customWater) || 0));
                    setCustomWater('');
                  }}
                  disabled={!customWater || parseFloat(customWater) <= 0}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {view === 'library' && (
        <div className="section">
          {meals.length > 0 && (
            <>
              <span className="card-label">Meals</span>
              <div className="log-list saved-meals">
                {meals.map((meal) => (
                  <div key={meal.id} className="log-item">
                    <div className="log-item-content clickable" onClick={() => logMeal(meal)}>
                      <span className="log-exercise">{meal.name}</span>
                      <span className="log-details">
                        {sumOf(meal.foods, 'calories')} cal · P:{sumOf(meal.foods, 'protein')}g C:
                        {sumOf(meal.foods, 'carbs')}g F:{sumOf(meal.foods, 'fat')}g
                      </span>
                      <span className="saved-meal-foods">
                        {meal.foods.map((food) => food.name).join(', ')}
                      </span>
                    </div>
                    <button
                      className="btn-delete"
                      onClick={() => removeMeal(meal.id)}
                      aria-label={`Delete ${meal.name}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              {library.length > 0 && <span className="card-label">Foods</span>}
            </>
          )}
          {library.length > 0 ? (
            <div className="log-list">
              {library.map((item) => (
                <div key={item.id} className="log-item">
                  <div className="log-item-content clickable" onClick={() => logFromLibrary(item)}>
                    <span className="log-exercise">{item.name}</span>
                    <span className="log-details">
                      {item.calories} cal · P:{item.protein}g C:{item.carbs}g F:{item.fat}g
                    </span>
                  </div>
                  <button className="btn-delete" onClick={() => removeFromLibrary(item.id)}>
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            meals.length === 0 && (
              <div className="empty-state">
                <span>No saved foods yet</span>
                <span className="empty-state-hint">
                  Save a food from Search, or a whole meal from your Log
                </span>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
