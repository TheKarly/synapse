import { useEffect, useRef } from 'react';

/**
 * Возвращает функцию, вызывающую callback с задержкой (debounce).
 * Удобно для автосохранения при вводе.
 */
export function useDebouncedCallback(callback, delay = 600) {
  const timer = useRef(null);
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => () => clearTimeout(timer.current), []);

  return (...args) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => cbRef.current(...args), delay);
  };
}
