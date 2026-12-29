// Turns a meal estimate copied from the Claude app into food entries.

// Saved as the instructions of a Claude Project, so every photo gets an answer
// parseMeal can read.
export const CLAUDE_INSTRUCTIONS = `You estimate the calories and macros in my food from a photo, a description, or both. I paste your answer into my food tracking app, so the format has to be exact.

FORMAT
Start every answer with one code block that has one line per food:
Food name (portion) | 000 cal | 00 P | 00 C | 00 F

Example:
\`\`\`
Grilled chicken breast (6 oz) | 280 cal | 52 P | 0 C | 6 F
White rice, cooked (1 cup) | 205 cal | 4 P | 45 C | 0 F
Olive oil, for cooking (1 tsp) | 40 cal | 0 P | 0 C | 5 F
\`\`\`

- P, C and F are grams of protein, carbs and fat.
- Numbers are for the whole portion I ate, not per serving or per 100g.
- Use whole numbers. No ranges, no "~", no blanks. Write 0 when it's zero.
- No total line, headings or notes inside the code block.
- Only use the | character between columns.

HOW TO ESTIMATE
- Trust sources in this order: what I tell you, a nutrition label in the photo, published numbers for a brand or restaurant (look them up if you can search the web), then your own estimate.
- With a label, multiply by how much I ate. If I don't say, assume one serving.
- Judge portions from things of known size, like the plate, fork, hand, can or packaging, and from how deep the food is.
- Count only what I'm eating. Leave out bones, peels, packaging and other people's plates.
- Use cooked weights for cooked food.
- Give oil, butter, dressing, sauce, cheese and drinks with calories their own line when you can see them or the dish is normally made with them.
- Keep a mixed dish like chili, a burrito or a casserole as one line, unless I list what's in it.
- Give your most likely number. Don't round down to be nice or up to be safe.
- Before you answer, check that each line's calories are close to 4 x P + 4 x C + 9 x F. Alcohol and high fiber foods can be off.

QUESTIONS
- Always give the code block with your best guess first, even when you have a question.
- Ask only if the answer could change the meal by more than about 150 calories or 15g of protein, and you can't tell from the photo or what I said. Ask one question at most, and make it quick to answer, like "Was that cooked in oil or dry?"
- Otherwise don't ask. Make the most likely assumption.
- When I answer or correct you, send the full code block again with every food in it, not just the line that changed.

AFTER THE CODE BLOCK
Write one short sentence with your biggest assumption, then your question if you have one. Nothing else.

If there's no food in the photo, say so and skip the code block.`;

const NUM = String.raw`(\d[\d,]*(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d[\d,]*(?:\.\d+)?))?`;

// Single letters have to be capitals, so "c" in a sentence isn't read as carbs
const LABELS = {
  calories: String.raw`(?:[Kk]?[Cc]als?|[Kk]?[Cc]alories|CAL|KCAL|CALORIES)`,
  protein: String.raw`(?:[Pp]rotein|PROTEIN|P)`,
  carbs: String.raw`(?:[Cc]arbs?|[Cc]arbohydrates?|CARBS|C)`,
  fat: String.raw`(?:[Tt]otal [Ff]at|[Ff]at|FAT|F)`,
};
const MACROS = ['protein', 'carbs', 'fat'];

const toNumber = (s) => parseFloat(s.replace(/,/g, ''));

// A range like "250-300" becomes its midpoint
function fromMatch(match) {
  if (!match) return null;
  const low = toNumber(match[1]);
  return Math.round(match[2] ? (low + toNumber(match[2])) / 2 : low);
}

// "52g protein"
const numberFirst = (text, key) =>
  fromMatch(text.match(new RegExp(String.raw`${NUM}\s*(?:g|grams)?\s*${LABELS[key]}\b`)));

// "Protein: 52g"
const labelFirst = (text, key) =>
  fromMatch(text.match(new RegExp(String.raw`\b${LABELS[key]}\s*[:=]?\s*[~≈]?\s*${NUM}`)));

function readMacros(text) {
  // One line sticks to one style. Mixing them would read "P: 52g C: 0g" as 52g carbs.
  for (const [read, other] of [
    [labelFirst, numberFirst],
    [numberFirst, labelFirst],
  ]) {
    const [protein, carbs, fat] = MACROS.map((key) => read(text, key));
    if (protein === null || carbs === null || fat === null) continue;
    const calories = read(text, 'calories') ?? other(text, 'calories');
    if (calories !== null) return { calories, protein, carbs, fat };
  }
  return null;
}

const cleanName = (s) =>
  s
    .replace(/[*_`]/g, '')
    .replace(/^\s*(?:[-•]|\d+[.)])\s+/, '')
    .replace(/[\s:;,|~≈–—-]+$/, '')
    .trim();

// Only a bare "Total", since foods can start with it too ("Total 0% Greek yogurt")
const isTotal = (name) =>
  /^(?:(?:meal|grand|overall|estimated|daily)\s+)?totals?(?:\s*\(.*\)|\s+(?:for|of)\s.*)?$/i.test(
    name
  );

// Column positions if this row is a table header, otherwise null
function readHeader(cells) {
  const find = (pattern) => cells.findIndex((cell) => pattern.test(cell.replace(/[*_]/g, '')));
  const columns = {
    calories: find(/^k?cal/i),
    protein: find(/^(?:protein|p\b)/i),
    carbs: find(/^(?:carb|c\b)/i),
    fat: find(/^(?:total )?(?:fat|f\b)/i),
  };
  if (Object.values(columns).includes(-1)) return null;
  return { ...columns, portion: find(/^(?:portion|serving|amount|quantity|size)/i) };
}

function readTableRow(cells, columns) {
  const read = (key) => fromMatch((cells[columns[key]] || '').match(new RegExp(NUM)));
  const [calories, protein, carbs, fat] = ['calories', ...MACROS].map(read);
  if ([calories, protein, carbs, fat].includes(null)) return null;
  const portion = cleanName(cells[columns.portion] || '');
  const name = cleanName(cells[0]);
  return { name: portion ? `${name} (${portion})` : name, calories, protein, carbs, fat };
}

// Returns { foods, skipped }. `skipped` holds rows that look like food but
// couldn't be read, so they can be shown instead of quietly dropped.
export function parseMeal(text) {
  const foods = [];
  const skipped = [];
  let columns = null;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\t/g, '|').replace(/\*\*/g, '').trim();
    if (!/[a-z]/i.test(line)) continue;

    const cells = line
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim());
    const isRow = cells.length >= 4;

    const header = isRow && readHeader(cells);
    if (header && !/\d/.test(line)) {
      columns = header;
      continue;
    }

    let food;
    if (isRow) {
      const macros = readMacros(cells.slice(1).join(' | '));
      food = macros ? { name: cleanName(cells[0]), ...macros } : null;
      if (!food && columns) food = readTableRow(cells, columns);
    } else {
      const macros = readMacros(line);
      const start = line.search(
        new RegExp(
          String.raw`[(~≈]*\s*(?:${NUM}\s*${LABELS.calories}\b|\b${LABELS.calories}\s*[:=])`
        )
      );
      food = macros && start > 0 ? { name: cleanName(line.slice(0, start)), ...macros } : null;
    }

    if (food?.name) {
      if (!isTotal(food.name)) foods.push(food);
    } else if (isRow && !isTotal(cleanName(cells[0]))) {
      skipped.push(cleanName(cells[0]) || line);
    }
  }
  return { foods, skipped };
}
