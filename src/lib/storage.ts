import { useEffect, useState } from 'react';

/** State that is kept in this browser only. Nothing is sent anywhere. */
export function useStored<T>(key: string, initial: T | (() => T)): [T, (v: T | ((p: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(`shadowseller:${key}`);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      /* storage blocked: fall back to the default */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem(`shadowseller:${key}`, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }, [key, value]);
  return [value, setValue];
}
