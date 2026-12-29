// USDA FoodData Central. This key ships inside the built JavaScript, so treat it
// as public. Get a new one at https://fdc.nal.usda.gov/api-key-signup.html
const API_KEY = '37iD5Faem85sXu7jxJsKNj0xnzRbw1ZSelpkkJAd';
const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const TIMEOUT_MS = 8000;

const GRAMS = { label: 'g', grams: 1 };

async function getJSON(path, params = {}) {
  const query = new URLSearchParams({ ...params, api_key: API_KEY });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}${path}?${query}`, { signal: controller.signal });
    const data = await res.json();
    if (!res.ok || data.error) {
      // Rate limiting can come back as a 200 with an error object in the body
      const code = data.error?.code;
      const err = new Error(data.error?.message || `HTTP ${res.status}`);
      err.isBadKey = /^API_KEY_/.test(code);
      err.isRateLimit = !err.isBadKey && (code === 'OVER_RATE_LIMIT' || res.status === 429);
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s,(/&-])[a-z]/g, (c) => c.toUpperCase());

// Matches in the main name (before the first comma) count double, and shorter
// descriptions win ties.
function scoreMatch(description, query) {
  const full = description.toLowerCase();
  const main = full.split(',')[0];
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const inMain = terms.filter((t) => main.includes(t)).length;
  const inFull = terms.filter((t) => full.includes(t)).length;
  return (inMain * 2 + inFull) * 100 - description.length;
}

const NUTRIENT_IDS = { calories: 1008, protein: 1003, carbs: 1005, fat: 1004 };

const readNutrient = (item, id) => item.foodNutrients.find((n) => n.nutrientId === id)?.value;

function toFood(item) {
  const nutrient = (id) => Math.round(readNutrient(item, id) || 0);
  // Values are per 100g
  return {
    fdcId: item.fdcId,
    name: titleCase(item.description),
    calories: nutrient(NUTRIENT_IDS.calories),
    protein: nutrient(NUTRIENT_IDS.protein),
    carbs: nutrient(NUTRIENT_IDS.carbs),
    fat: nutrient(NUTRIENT_IDS.fat),
    measures: [GRAMS],
  };
}

async function searchBasic(query) {
  const data = await getJSON('/foods/search', {
    query,
    dataType: 'SR Legacy',
    pageSize: 25,
    sortBy: 'score',
    sortOrder: 'desc',
  });
  return (data.foods || [])
    .filter((item) => item.description && item.foodNutrients)
    .map((item) => ({ food: toFood(item), score: scoreMatch(item.description, query) }))
    .filter(({ food }) => food.calories > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ food }) => food);
}

// ─── Packaged foods ───

// Labels come from many companies, so units arrive in several spellings. "MG" is
// a mislabeled gram (a cup of cereal isn't 30mg).
const BASE_UNITS = { g: 'g', grm: 'g', mg: 'g', ml: 'ml', mlt: 'ml' };
const HOUSEHOLD_CODES = { ONZ: 'oz', OZA: 'fl oz', GRM: 'g', MLT: 'ml' };

// USDA shouts most labels. Leave the ones that already have lowercase alone.
const calm = (s) => (/[a-z]/.test(s) ? s : titleCase(s)).replace(/- /g, '-').trim();

// "PROTEIN CHIPS, SEA SALT, SEA SALT" and "ORANGE BAR, ORANGE" repeat themselves
function dropRepeats(description) {
  const kept = [];
  description.split(',').forEach((part) => {
    const text = part.trim();
    if (text && !kept.some((k) => k.toLowerCase().includes(text.toLowerCase()))) kept.push(text);
  });
  return kept.join(', ');
}

// "1 bar (60g)" first, then plain grams or ml
function labelServings({ servingSize, servingSizeUnit, householdServingFullText }) {
  const unit = BASE_UNITS[(servingSizeUnit || '').toLowerCase()];
  if (!unit || !(servingSize > 0)) return [GRAMS];
  const size = `${Math.round(servingSize * 10) / 10}${unit}`;
  let household = (householdServingFullText || '')
    .split('|')[0]
    .replace(/\b(ONZ|OZA|GRM|MLT)\b/g, (code) => HOUSEHOLD_CODES[code])
    .replace(/(\d)\.0+\b/g, '$1')
    .replace(/^none$/i, '')
    .trim();
  if (household === household.toUpperCase() || /^[\d./\s]+[A-Z]+$/.test(household)) {
    household = household.toLowerCase();
  }
  // Some just repeat the weight
  if (!household || /^[\d.\s]+(g|ml)$/i.test(household)) household = '1 serving';
  const label = /\d\s*(g|ml)\b/i.test(household) ? household : `${household} (${size})`;
  return [
    { label, grams: servingSize },
    { label: unit, grams: 1 },
  ];
}

function toPackagedFood(item) {
  const owner = /not a branded item/i.test(item.brandOwner) ? '' : item.brandOwner;
  const brand = calm((item.brandName || owner || '').trim());
  const description = calm(dropRepeats(item.description));
  const hasBrand = description.toLowerCase().includes(brand.toLowerCase());
  const name = (hasBrand ? description : `${brand} ${description}`)
    .replace(`${brand}, `, `${brand} `)
    // "Coke Zero" + "Zero Calorie Cola"
    .replace(/\b(\w+) \1\b/gi, '$1');
  // Not rounded here. A 355ml can would multiply the rounding error.
  const nutrients = Object.fromEntries(
    Object.entries(NUTRIENT_IDS).map(([key, id]) => [key, readNutrient(item, id) || 0])
  );
  return {
    fdcId: item.fdcId,
    name,
    brand,
    ...nutrients,
    measures: labelServings(item),
  };
}

// Zero is fine (diet soda), missing isn't. Pure fat is 900 per 100g, so anything
// past that is a typo on USDA's side.
function hasRealCalories(item) {
  const calories = readNutrient(item, NUTRIENT_IDS.calories);
  return calories !== undefined && calories <= 910;
}

// The same product gets listed again every time its label is resubmitted, often
// with the words shuffled or an extra "s".
function productKey({ name, measures: [serving], ...food }) {
  const words =
    name
      .toLowerCase()
      .replace(/s\b/g, '')
      .match(/[\p{L}\p{N}]+/gu) || [];
  const perServing = Object.keys(NUTRIENT_IDS).map((k) =>
    Math.round((food[k] * serving.grams) / 100)
  );
  return [
    words.sort().join(' '),
    serving.label.toLowerCase().replace(/\s/g, ''),
    ...perServing,
  ].join('|');
}

// Products from a brand that matches the search go first, then shorter names
function scorePackaged(food, terms) {
  const name = food.name.toLowerCase();
  const brand = food.brand.toLowerCase();
  const matched = terms.filter((t) => name.includes(t)).length;
  const brandMatch = terms.some((t) => brand.startsWith(t)) ? 1 : 0;
  return (matched * 2 + brandMatch) * 100 - name.length;
}

async function searchPackaged(query) {
  const terms = query
    .toLowerCase()
    // iPhone keyboards type curly apostrophes
    .replace(/’/g, "'")
    .replace(/[^\p{L}\p{N}.%']+/gu, ' ')
    .split(' ')
    .filter((t) => /[\p{L}\p{N}]/u.test(t));
  if (terms.length === 0) return [];
  const request = (q) =>
    getJSON('/foods/search', { query: q, dataType: 'Branded', pageSize: 50 }).then(
      (data) => data.foods || []
    );
  // "+" makes a word required. Without it "quest bar" returns every bar there is.
  // If nothing has every word (a typo, usually), take the closest matches.
  let items = await request(terms.map((t) => `+${t}`).join(' '));
  if (items.length === 0 && terms.length > 1) items = await request(terms.join(' '));

  const seen = new Set();
  return items
    .filter((item) => item.description && item.foodNutrients && hasRealCalories(item))
    .map(toPackagedFood)
    .sort((a, b) => scorePackaged(b, terms) - scorePackaged(a, terms))
    .filter((food) => {
      const key = productKey(food);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Retries once on a flaky connection. A bad key or rate limit won't fix itself.
export async function searchFoods(query, type = 'basic') {
  const search = type === 'packaged' ? searchPackaged : searchBasic;
  try {
    return await search(query);
  } catch (err) {
    if (err.isBadKey || err.isRateLimit) throw err;
    return search(query);
  }
}

// Household servings ("1 large", "1 cup") with grams always last as a fallback
export async function fetchMeasures(fdcId) {
  try {
    const data = await getJSON(`/food/${fdcId}`);
    const portions = (data.foodPortions || [])
      .filter((p) => p.gramWeight && p.modifier)
      .map((p) => ({ label: `${p.amount ?? 1} ${p.modifier}`, grams: p.gramWeight }));
    return [...portions, GRAMS];
  } catch {
    return [GRAMS];
  }
}
