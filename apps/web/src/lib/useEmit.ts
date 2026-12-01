import { useCallback, useState } from 'react';
import { game, type AckOf, type EventName, type PayloadOf } from './game';

type Success<E extends EventName> = Extract<AckOf<E>, { ok: true }>;

/**
 * Emit a game event with busy + error state for the button that triggered it.
 * Resolves to the ack on success, or null (and sets `error`) on failure.
 */
export function useEmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emit = useCallback(async <E extends EventName>(event: E, payload: PayloadOf<E>): Promise<Success<E> | null> => {
    setBusy(true);
    setError(null);
    try {
      const res = await game.emitAck(event, payload);
      if (!res.ok) {
        setError(res.error.message);
        return null;
      }
      return res as Success<E>;
    } catch (e) {
      setError((e as Error).message || 'Something went wrong.');
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  return { emit, busy, error, setError };
}
