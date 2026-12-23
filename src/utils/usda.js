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

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s,(/-])[a-z]/g, (c) => c.toUpperCase());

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

function toFood(item) {
  const nutrient = (id) =>
    Math.round(item.foodNutrients.find((n) => n.nutrientId === id)?.value || 0);
  // Values are per 100g
  return {
    fdcId: item.fdcId,
    name: titleCase(item.description),
    calories: nutrient(1008),
    protein: nutrient(1003),
    carbs: nutrient(1005),
    fat: nutrient(1004),
    measures: [GRAMS],
  };
}

async function searchOnce(query) {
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

// Retries once on a flaky connection. A bad key or rate limit won't fix itself.
export async function searchFoods(query) {
  try {
    return await searchOnce(query);
  } catch (err) {
    if (err.isBadKey || err.isRateLimit) throw err;
    return searchOnce(query);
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
