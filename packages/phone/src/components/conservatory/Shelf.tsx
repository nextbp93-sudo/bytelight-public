import React, { useRef, useState } from 'react';
import { collection, labels } from './garden';
import { Art } from './GardenPages';
import type { useGarden } from './useGarden';

const clues = [
  '',
  'Plant a flower in the garden.',
  'Catch a firefly after dark.',
  '',
  'Pet Pip by the pond.',
  'Feed the koi three times.',
];
export function Shelf({ garden }: { garden: ReturnType<typeof useGarden> }) {
  const { book, busy, notes, update } = garden;
  const unlocked = collection(book, notes.filter((n) => n.flower >= 0).length);
  const recent = book.visits[0]?.globe;
  const start = typeof recent === 'number' && recent >= 3 && recent <= 5 && unlocked[recent] ? recent : 3;
  const [id, pick] = useState(start);
  const [cycle, shake] = useState(recent === start ? 1 : 0);
  const grab = useRef(0);
  const snow = id >= 3,
    available = unlocked[id];
  const play = () => {
    if (!available) return;
    shake((n) => n + 1);
    if (!snow && !busy)
      void update((b) => ({
        ...b,
        cultivated: b.cultivated || id === 1,
        water: b.water.map((v, i) => (id === i ? Math.min(10000, v + 1) : v)),
      }));
  };
  return (
    <>
      <button
        key={id + '-' + cycle}
        className={'cg-object ' + (available ? '' : 'sealed') + (cycle ? ' played' : '')}
        disabled={!available || (!snow && busy)}
        aria-label={snow ? 'Shake globe' : 'Mist terrarium'}
        onPointerDown={(e) => {
          grab.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (snow && e.currentTarget.hasPointerCapture(e.pointerId) && Math.abs(e.clientX - grab.current) > 25) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            play();
          }
        }}
        onClick={play}
      >
        <Art n={id} />
        {available && (
          <span className={snow ? 'cg-snow' : 'cg-mist'}>
            {Array.from({ length: snow ? 48 : 4 + Math.min(16, book.water[id] * 2) }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 94) + 3 + '%',
                  animationDelay: (cycle ? -(i % 13) * 0.09 : -i * 0.43) + 's',
                  animationDuration: (snow ? 2 : 1.3) + ((i * 17) % 11) * 0.13 + 's',
                }}
              />
            ))}
          </span>
        )}
      </button>
      <h3>{labels[id]}</h3>
      {available ? (
        <button className="cg-btn" onClick={play} disabled={!snow && busy}>
          {snow ? 'Shake the globe' : 'Mist the glass · ' + book.water[id]}
        </button>
      ) : (
        <p>{clues[id]}</p>
      )}
      {!snow && available && (
        <small>
          {book.water[id] < 8 ? 'Each mist wakes two more little lights.' : 'The whole terrarium is aglow.'}
        </small>
      )}
      <div className="cg-grid cg-cabinet">
        {labels.map((title, i) => (
          <button
            key={title}
            aria-label={title}
            aria-pressed={i === id}
            className={unlocked[i] ? '' : 'sealed'}
            onClick={() => {
              pick(i);
              shake(0);
            }}
          >
            <Art n={i} />
            {!unlocked[i] && <span>✧</span>}
          </button>
        ))}
      </div>
      <small>{unlocked.filter(Boolean).length} of 6 keepsakes · Tap a shadow for a clue.</small>
    </>
  );
}
