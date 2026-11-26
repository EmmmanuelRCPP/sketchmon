import type { CreatureType } from '@sketchmon/shared';

export const TYPE_INFO: Record<CreatureType, { label: string; icon: string }> = {
  rock: { label: 'Rock', icon: '✊' },
  paper: { label: 'Paper', icon: '✋' },
  scissors: { label: 'Scissors', icon: '✌️' },
};

export function TypeBadge({ type }: { type: CreatureType }) {
  const t = TYPE_INFO[type];
  return (
    <span className={`type-badge ${type}`}>
      <span aria-hidden>{t.icon}</span>
      {t.label}
    </span>
  );
}
