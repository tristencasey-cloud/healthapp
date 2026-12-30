// The colors for each one are at the top of App.css
export const THEMES = [
  { key: 'charcoal', label: 'Charcoal' },
  { key: 'black', label: 'Black' },
  { key: 'midnight', label: 'Midnight' },
  { key: 'forest', label: 'Forest' },
  { key: 'light', label: 'Light' },
];

export const DEFAULT_ACCENT = '#e8734a';

// Anything unknown is Charcoal, including the 'dark' that versions before v0.10.0 saved
export const themeKey = (saved) =>
  THEMES.some(({ key }) => key === saved) ? saved : THEMES[0].key;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, amount) => a.map((v, i) => Math.round(v + (b[i] - v) * amount));
const css = (rgb, alpha = 1) => `rgba(${rgb.join(', ')}, ${alpha})`;

const luminance = (rgb) =>
  rgb
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = [255, 255, 255];
const BLACK = [17, 17, 16];

// Moves a color toward white or black until it reads on every background
function readable(color, backgrounds, ratio) {
  const target = luminance(backgrounds[0]) > 0.2 ? BLACK : WHITE;
  for (let amount = 0; amount < 1; amount += 0.04) {
    const next = mix(color, target, amount);
    if (backgrounds.every((bg) => contrast(next, bg) >= ratio)) return next;
  }
  return target;
}

// Any accent can be picked, so each theme adjusts it as little as it needs to:
// --accent for fills and lines, --accent-ink for text, --accent-text on top of a fill
export function accentColors(hex, bg, card, input) {
  const accent = readable(toRgb(hex), [card, bg], 3);
  const tinted = [card, bg, input].map((surface) => mix(surface, accent, 0.12));
  return {
    accent,
    ink: readable(accent, [card, bg, input, ...tinted], 4.5),
    text: contrast(WHITE, accent) >= 3 ? WHITE : BLACK,
  };
}

export function applyTheme(savedTheme, accentHex) {
  const root = document.documentElement;
  root.dataset.theme = themeKey(savedTheme);
  const styles = window.getComputedStyle(root);
  const [bg, card, input] = ['--bg', '--bg-card', '--bg-input'].map((name) =>
    styles.getPropertyValue(name).trim()
  );
  const { accent, ink, text } = accentColors(accentHex, toRgb(bg), toRgb(card), toRgb(input));
  root.style.setProperty('--accent', css(accent));
  root.style.setProperty('--accent-ink', css(ink));
  root.style.setProperty('--accent-text', css(text));
  root.style.setProperty('--accent-soft', css(accent, 0.12));
  root.style.setProperty('--accent-glow', css(accent, 0.25));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}
