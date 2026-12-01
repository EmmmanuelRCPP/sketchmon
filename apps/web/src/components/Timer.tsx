import { useEffect, useState } from 'react';

/** Seconds left until an epoch-ms deadline, re-rendering every 250 ms. */
export function useSecondsLeft(endsAt: number | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return endsAt ? Math.max(0, (endsAt - now) / 1000) : Infinity;
}

/** Counts down to an epoch-ms deadline; turns red under 10 s (spec section 8). */
export function Timer({ endsAt, label }: { endsAt: number | null | undefined; label?: string }) {
  const secs = useSecondsLeft(endsAt);
  if (!endsAt) return null;
  const left = Math.ceil(secs);
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <span className={`timer${left < 10 ? ' urgent' : ''}`} role="timer">
      {label ? `${label} ` : ''}
      {text}
    </span>
  );
}
