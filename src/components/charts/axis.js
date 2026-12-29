import { useEffect, useRef, useState } from 'react';

function niceStep(rough) {
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough);
}

// From 0 up to a clean number, in 2 to 4 even steps
export function axisTicks(max) {
  const step = niceStep((max || 1) / 4);
  const count = Math.ceil(max / step) || 1;
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

// For lines, which don't have to start at 0
export function rangeTicks(min, max) {
  const spread = max - min || Math.abs(max) * 0.1 || 1;
  const step = niceStep(spread / 3);
  const first = Math.floor(min / step);
  const last = Math.max(Math.ceil(max / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

// Width of an element in pixels, so a chart can draw at its real size
export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new window.ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
