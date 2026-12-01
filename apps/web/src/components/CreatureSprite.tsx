import type { Creature } from '@sketchmon/shared';
import { useCutout } from '../lib/cutout';

/**
 * A creature drawing as a cut-out sprite standing on the arena (no card, no white square).
 * `data-creature` lets the battle screen find it to play attack/hit animations.
 */
export function CreatureSprite({ creature, className = '' }: { creature: Pick<Creature, 'id' | 'name' | 'imageUrl' | 'hp'>; className?: string }) {
  const cut = useCutout(creature.imageUrl);
  const fainted = creature.hp <= 0;
  return (
    <div className={`sd-sprite${fainted ? ' fainted' : ''}${cut.ready ? ' ready' : ''} ${className}`} data-creature={creature.id}>
      {cut.empty ? (
        <div className="sd-sprite-blank" role="img" aria-label={`${creature.name} (blank drawing)`}>
          ?
        </div>
      ) : (
        <img src={cut.src} alt={creature.name} draggable={false} />
      )}
    </div>
  );
}

/** Small cut-out icon, like the party icons on Showdown's switch buttons. */
export function CreatureIcon({ imageUrl, name }: { imageUrl: string; name: string }) {
  const cut = useCutout(imageUrl);
  if (cut.empty) return <span className="sd-icon blank" aria-hidden>?</span>;
  return <img className={`sd-icon${cut.ready ? '' : ' loading'}`} src={cut.src} alt={name} draggable={false} />;
}
