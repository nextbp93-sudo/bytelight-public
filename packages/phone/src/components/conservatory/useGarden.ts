import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../bytelight/api';
import { type Book, type Moment, readBook, setting, message, moments } from './garden';

// Ordinary signed house notes make the bench and new blooms accessible to
// companions through their existing note tool. Keep personal wishes out of Notes.
async function getNotes() {
  const r = await api.get('/api/notes', { cache: 'no-store' });
  if (!r.ok) throw Error('Notes unavailable');
  return moments(await r.json());
}
async function getBook() {
  const r = await api.get('/api/settings', { cache: 'no-store' });
  if (!r.ok) throw Error('Settings unavailable');
  const { config } = await r.json();
  if (!config || typeof config !== 'object') throw Error('Missing settings');
  return { current: readBook(config[setting]), previous: config[setting] ?? null };
}
export function useGarden() {
  const [book, setBook] = useState<Book>(() => readBook());
  const [notes, setNotes] = useState<Moment[]>([]);
  const [error, warn] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false),
    generation = useRef(0);
  const refresh = useCallback(async () => {
    if (lock.current) return;
    const id = ++generation.current;
    try {
      const [next, mail] = await Promise.all([getBook(), getNotes()]);
      if (id !== generation.current) return;
      setBook(next.current);
      setNotes(mail);
      warn('');
      setReady(true);
    } catch {
      if (id === generation.current) warn('Couldn’t refresh the garden. Tap to retry.');
    }
  }, []);
  useEffect(() => {
    void refresh();
    const resume = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', resume);
    return () => {
      generation.current++;
      document.removeEventListener('visibilitychange', resume);
    };
  }, [refresh]);
  async function change(write: () => Promise<void>) {
    if (lock.current || !ready) return false;
    lock.current = true;
    generation.current++;
    setBusy(true);
    warn('');
    try {
      await write();
      return true;
    } catch {
      warn('Couldn’t save that change. Tap to refresh.');
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const update = (fn: (b: Book) => Book) =>
    change(async () => {
      // Reapply the edit to a fresh book if another visitor just saved.
      for (let attempt = 0; attempt < 3; attempt++) {
        const {current, previous} = await getBook();
        const next = fn(current);
        const r = await api.put('/api/settings', { key: setting, value: JSON.stringify(next), previous });
        if (r.status === 409) continue;
        if (!r.ok) throw Error();
        setBook(next);
        return;
      }
      throw Error('Busy garden');
    });
  const leave = (flower: number, body: string) =>
    change(async () => {
      const now = new Date();
      const note = {
        id: String(now.getTime()),
        timestamp: now.toISOString(),
        color: flower < 0 ? '#e9d5c6' : '#e4c1cb',
        text: message(flower, body),
      };
      const res = await api.post('/api/notes/' + note.id, note);
      if (!res.ok) throw Error();
      setNotes((old) => [...moments([note]), ...old]);
    });
  return { book, notes, ready, busy: busy || !ready, error, update, leave, refresh };
}
