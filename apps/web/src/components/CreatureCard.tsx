import type { Creature } from '@sketchmon/shared';
import { HpBar } from './HpBar';
import { TypeBadge } from './TypeBadge';

type Variant = 'target' | 'active' | 'bench' | 'gallery' | 'plain';

interface Props {
  creature: Pick<Creature, 'name' | 'type' | 'str' | 'spd' | 'maxHp' | 'imageUrl'> & { hp?: number };
  variant?: Variant;
  owner?: string;
  onClick?: () => void;
  pressed?: boolean;
  disabled?: boolean;
  showHp?: boolean;
}

/** Image, name, type, HP and STR/SPD. KO'd creatures render greyscale. */
export function CreatureCard({ creature: c, variant = 'plain', owner, onClick, pressed, disabled, showHp = true }: Props) {
  const ko = c.hp !== undefined && c.hp <= 0;
  const className = `creature ${variant}${ko ? ' ko' : ''}`;
  const body = (
    <>
      <div className="art">
        <img src={c.imageUrl} alt={`Drawing of ${c.name}`} draggable={false} />
      </div>
      <div className="title">
        <strong title={c.name}>{c.name}</strong>
        <TypeBadge type={c.type} />
      </div>
      {showHp && <HpBar hp={c.hp ?? c.maxHp} maxHp={c.maxHp} />}
      <div className="stats">
        <span>STR {c.str}</span>
        <span>SPD {c.spd}</span>
        {!showHp && <span>HP {c.maxHp}</span>}
      </div>
      {owner && <div className="owner">by {owner}</div>}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick} aria-pressed={pressed} disabled={disabled}>
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}
