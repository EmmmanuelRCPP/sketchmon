import { useEffect, useState } from 'react';
import type { CreatureType, GalleryCreature, GalleryStats } from '@sketchmon/shared';
import { CreatureCard } from '../components/CreatureCard';
import { TYPE_INFO, TypeBadge } from '../components/TypeBadge';
import { getGallery } from '../lib/api';
import { platform } from '../lib/platform';
import { navigate } from '../lib/router';
import { useStore } from '../store/useStore';

type Filter = 'all' | CreatureType;

export function GalleryScreen() {
  const userId = useStore((s) => s.auth?.user.userId);
  const [items, setItems] = useState<GalleryCreature[] | null>(null);
  const [stats, setStats] = useState<GalleryStats>({ matches: 0, wins: 0, creatures: 0 });
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<GalleryCreature | null>(null);

  useEffect(() => {
    if (!userId) return;
    void getGallery(userId).then((g) => {
      setItems(g.creatures);
      setStats(g.stats);
    });
  }, [userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = (items ?? []).filter((c) => filter === 'all' || c.type === filter);

  return (
    <main className="page stack">
      <div className="row spread">
        <h1 className="on-bg" style={{ margin: 0 }}>
          My gallery
        </h1>
        <button className="btn secondary small" onClick={() => navigate('/')}>
          ← Home
        </button>
      </div>

      <div className="statcard" style={{ maxWidth: 480 }}>
        <div className="stat">
          <div className="k">Matches</div>
          <div className="v">{stats.matches}</div>
        </div>
        <div className="stat">
          <div className="k">Wins</div>
          <div className="v">{stats.wins}</div>
        </div>
        <div className="stat">
          <div className="k">Creatures</div>
          <div className="v">{stats.creatures}</div>
        </div>
      </div>

      <div className="tabs" role="tablist" style={{ maxWidth: 480 }}>
        {(['all', 'rock', 'paper', 'scissors'] as Filter[]).map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : `${TYPE_INFO[f].icon} ${TYPE_INFO[f].label}`}
          </button>
        ))}
      </div>

      {items === null ? (
        <p className="on-bg muted">Loading…</p>
      ) : shown.length === 0 ? (
        <section className="card center">
          <p className="muted" style={{ margin: 0 }}>
            {items.length === 0 ? 'No creatures yet. Finish a match and the ones you drew show up here.' : 'No creatures of this type yet.'}
          </p>
        </section>
      ) : (
        <div className="grid">
          {shown.map((c) => (
            <CreatureCard key={c.creatureId} creature={c} variant="gallery" showHp={false} onClick={() => setOpen(c)} />
          ))}
        </div>
      )}

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(null)}>
          <div className="card modal stack" role="dialog" aria-modal="true" aria-label={open.name} onClick={(e) => e.stopPropagation()}>
            <div className="row spread">
              <h2 style={{ margin: 0 }}>{open.name}</h2>
              <TypeBadge type={open.type} />
            </div>
            <div className="creature" style={{ border: 0, padding: 0 }}>
              <div className="art">
                <img src={open.imageUrl} alt={`Drawing of ${open.name}`} />
              </div>
            </div>
            <p style={{ margin: 0 }}>
              <strong>Prompt:</strong> “{open.prompt}” <span className="muted">by {open.promptAuthor}</span>
            </p>
            <div className="statcard">
              <div className="stat">
                <div className="k">HP</div>
                <div className="v">{open.maxHp}</div>
              </div>
              <div className="stat">
                <div className="k">STR</div>
                <div className="v">{open.str}</div>
              </div>
              <div className="stat">
                <div className="k">SPD</div>
                <div className="v">{open.spd}</div>
              </div>
            </div>
            <p className="muted small" style={{ margin: 0 }}>
              {open.ownerWon ? '🏆 You won this match · ' : ''}
              {new Date(open.createdAt).toLocaleDateString()}
            </p>
            <div className="row">
              <button className="btn secondary grow" onClick={() => platform.saveCreature(open)}>
                Save
              </button>
              <button className="btn secondary grow" onClick={() => platform.shareCreature(open)}>
                Share
              </button>
              <button className="btn grow" onClick={() => setOpen(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
