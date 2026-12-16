import { useState } from 'react';

/**
 * Stan widoczności serii na wykresie (przełączniki „pokaż/ukryj”).
 * Przechowuje serie UKRYTE, więc nowe serie są domyślnie widoczne.
 * Ostatniej widocznej serii nie da się ukryć – wykres nigdy nie jest pusty.
 *
 * @param {string[]} ids      identyfikatory wszystkich serii wykresu
 * @param {string[]} [hiddenAtStart] serie ukryte na starcie
 */
export function useSeriesToggle(ids, hiddenAtStart = []) {
  const [hidden, setHidden] = useState(() => new Set(hiddenAtStart));

  const isOn = (id) => !hidden.has(id);
  const toggle = (id) => setHidden((prev) => {
    const next = new Set(prev);
    if (next.has(id)) {
      next.delete(id);
    } else {
      const visibleCount = ids.filter((i) => !next.has(i)).length;
      if (visibleCount <= 1) return prev;
      next.add(id);
    }
    return next;
  });
  const showAll = () => setHidden(new Set());
  const showOnly = (id) => setHidden(new Set(ids.filter((i) => i !== id)));
  const hiddenCount = ids.filter((id) => hidden.has(id)).length;

  return { isOn, toggle, showAll, showOnly, hiddenCount };
}
