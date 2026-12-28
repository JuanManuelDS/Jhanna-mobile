import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

const DELAY_MS = 800;

// For text fields: returns [change, flush]. `change(value)` calls `save(value)` once the
// typing pauses. What is still waiting is saved by `flush()`, when the app goes to the
// background and when the screen closes, so nothing typed is lost.
export function useAutoSave(save) {
  const saveRef = useRef(save);
  saveRef.current = save;
  const pending = useRef(null);
  const timer = useRef(null);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!pending.current) return;
    const { value } = pending.current;
    pending.current = null;
    saveRef.current(value);
  }, []);

  const change = useCallback(
    (value) => {
      pending.current = { value };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, DELAY_MS);
    },
    [flush]
  );

  useEffect(() => {
    const appState = AppState.addEventListener('change', (next) => {
      if (next !== 'active') flush();
    });
    return () => {
      appState.remove();
      flush();
    };
  }, [flush]);

  return [change, flush];
}
