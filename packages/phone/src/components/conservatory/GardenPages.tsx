import React, { useState } from 'react';
import { dateLabel, kinds, meanings, type Moment } from './garden';
import { useGarden } from './useGarden';
import './glass.css';

export function Art({ n }: { n: number }) {
  return (
    <i
      className="cg-art"
      aria-hidden="true"
      style={{ backgroundPosition: (n % 3) * 50 + '% ' + (Math.floor(n / 3) * 100) / 3 + '%' }}
    />
  );
}

export function Page({ entry, children }: { entry: Moment; children?: React.ReactNode }) {
  return (
    <article className="cg-page">
      {entry.flower >= 0 && <Art n={6 + entry.flower} />}
      <div>
        <small>
          {entry.author} · {dateLabel(entry.when)}
        </small>
        {entry.flower >= 0 && (
          <h4>
            {kinds[entry.flower]} · {meanings[entry.flower]}
          </h4>
        )}
        {entry.body && <p>{entry.body}</p>}
        {children}
      </div>
    </article>
  );
}

export function Planting({
  garden,
  bench,
  done,
}: {
  garden: ReturnType<typeof useGarden>;
  bench: boolean;
  done: (s: string) => void;
}) {
  const { busy, book, notes, leave, update } = garden;
  const [seed, choose] = useState(0);
  const [words, type] = useState('');
  const [writing, compose] = useState(false);
  const entries = notes.filter((n) => (bench ? n.flower === -1 : n.flower >= 0));
  if (writing)
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || (bench && !words.trim())) return;
          if (await leave(bench ? -1 : seed, words)) {
            compose(false);
            type('');
            done(bench ? 'A note is waiting on the bench.' : kinds[seed] + ' planted in the garden.');
          }
        }}
      >
        {!bench && (
          <>
            <div className="cg-grid">
              {kinds.map((k, i) => (
                <button key={k} type="button" aria-pressed={seed === i} onClick={() => choose(i)}>
                  <Art n={i + 6} />
                  {k}
                </button>
              ))}
            </div>
            <p className="cg-verse">{meanings[seed]}</p>
          </>
        )}
        <label>
          {bench ? 'Leave a note for Ash' : 'What should this flower remember?'}
          <textarea
            value={words}
            maxLength={600}
            rows={3}
            onChange={(e) => type(e.target.value)}
            placeholder={bench ? 'Meet me here when…' : 'A few words, if you like…'}
          />
        </label>
        <small>
          {bench ? 'Bench notes' : 'Flowers and memories'} also appear in shared Notes. You can edit or remove them
          there.
        </small>
        <div className="cg-row">
          <button type="button" className="cg-btn" onClick={() => compose(false)}>
            Cancel
          </button>
          <button className="cg-btn gold" disabled={busy || (bench && !words.trim())}>
            {bench ? 'Leave note' : 'Plant flower'}
          </button>
        </div>
      </form>
    );
  return (
    <>
      <button className="cg-btn gold" disabled={busy} onClick={() => compose(true)}>
        {bench ? 'Leave a note' : 'Plant a flower'}
      </button>
      {bench && book.visits.length > 0 && (
        <details className="cg-visits">
          <summary>
            <small>Visitor book · {dateLabel(book.visits[0].when)}</small>
            {book.visits[0].who} {book.visits[0].line}
          </summary>
          {book.visits.slice(1).map((v,i) => (
            <p key={v.when + i}>
              <small>{dateLabel(v.when)} · {new Date(v.when).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</small>
              {v.who} {v.line}
            </p>
          ))}
        </details>
      )}
      {!entries.length && (!bench || !book.visits.length) && (
        <p className="cg-verse">
          {bench
            ? 'The velvet is still warm. Someone saved you a seat.'
            : 'Six flowers, six meanings. Choose one for a day you want to remember.'}
        </p>
      )}
      {entries.map((n) => (
        <Page entry={n} key={n.id}>
          {!bench &&
            (book.pressed.includes(n.id) ? (
              <small>✧ Pressed in Journal</small>
            ) : (
              <button
                className="cg-press"
                disabled={busy}
                onClick={async () => {
                  if (await update((b) => ({ ...b, pressed: [n.id, ...b.pressed.filter((id) => id !== n.id)] })))
                    done('Find this bloom in Journal → Pressings.');
                }}
              >
                Press into Journal
              </button>
            ))}
        </Page>
      ))}
      <details>
        <summary>How to leave something from Notes</summary>
        <p>
          {bench
            ? 'Start a shared note with [Bench] to leave it here. Ash can do this too.'
            : 'Start a shared note with [Garden Rose] or swap Rose for another flower in the seed tray. Keep the tag when editing. Removing the note removes its pressing too.'}
        </p>
      </details>
    </>
  );
}

export function Pressings() {
  const { book, notes, busy, error, refresh } = useGarden();
  const entries = book.pressed
    .map((id) => notes.find((n) => n.id === id && n.flower >= 0))
    .filter((n): n is Moment => !!n);
  return (
    <div className="cg-journal">
      {error ? (
        <button onClick={refresh}>{error}</button>
      ) : busy ? (
        'Opening the press…'
      ) : entries.length ? (
        entries.map((n) => <Page key={n.id} entry={n} />)
      ) : (
        <p>Plant a flower in the Conservatory, then press it into these pages.</p>
      )}
    </div>
  );
}
