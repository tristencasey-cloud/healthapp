export function applyAccent(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const { style } = document.documentElement;
  style.setProperty('--accent', hex);
  style.setProperty('--accent-soft', `rgba(${r},${g},${b},0.12)`);
  style.setProperty('--accent-glow', `rgba(${r},${g},${b},0.25)`);
}
