import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Keeps a page on one screen without scrolling: starts roomy (0) and goes one step denser while the page is
 * taller than its scroll container, up to `max`. Text length, font size and system bars all count, because
 * the real height is measured. If even the densest step is too tall, the page scrolls.
 */
export function useFit<T extends HTMLElement>(max: number) {
  const ref = useRef<T>(null);
  const [level, setLevel] = useState(0);

  useLayoutEffect(() => {
    const page = ref.current;
    const box = page?.parentElement;
    if (!page || !box) return;
    const check = () => { if (box.scrollHeight > box.clientHeight) setLevel((l) => Math.min(max, l + 1)); };
    check();
    // the system bars can appear after the first layout, and the window can shrink
    const grown = new ResizeObserver(check);
    grown.observe(page);
    grown.observe(box);
    return () => grown.disconnect();
  }, [level, max]);

  // the page opens while the phone is still turning back from the landscape camera
  useLayoutEffect(() => {
    const again = () => setLevel(0);
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, []);

  return { ref, level };
}
