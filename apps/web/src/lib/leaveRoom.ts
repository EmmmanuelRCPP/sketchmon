import type { Phase } from '@sketchmon/shared';
import { game } from './game';
import { navigate } from './router';

/** Phases where leaving counts as a forfeit, so we ask first. */
export const isMidMatch = (phase: Phase | undefined) => phase === 'prompt' || phase === 'draw' || phase === 'battle';

/** Leave the current room and go home. With `ask`, confirms "Leave match?" first. */
export async function leaveRoom(ask: boolean): Promise<boolean> {
  if (ask && !window.confirm('Leave match?')) return false;
  navigate('/', { replace: true });
  await game.emitAck('room:leave', {});
  return true;
}
