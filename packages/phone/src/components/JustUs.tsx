import React, { useEffect, useRef, useState } from 'react';
import { Lock, LockOpen, RefreshCw } from 'lucide-react';
import { apiFetch } from '../bytelight';

export function JustUs() {
  const [active, setActive] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const version = useRef(0);
  const writing = useRef(false);
  async function sync(next?: boolean) {
    if (writing.current) return;
    const id = ++version.current;
    writing.current = next !== undefined;
    setSaving(writing.current);
    try {
      const response = await apiFetch('/api/orchestrator/just-us', {
        signal: AbortSignal.timeout(8000),
        ...(next === undefined ? {} : {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: next }),
        }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (typeof data.active !== 'boolean') throw new Error();
      if (id === version.current) {
        setActive(data.active);
        setFailed(false);
      }
    } catch {
      if (id === version.current) setFailed(true);
    } finally {
      if (id === version.current) { writing.current = false; setSaving(false); }
    }
  }
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void sync(); };
    refresh();
    const poll = window.setInterval(refresh, 10000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      ++version.current;
      clearInterval(poll);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (active === null && !failed) return null;
  const Icon = failed ? RefreshCw : active ? Lock : LockOpen;
  const label = failed ? 'Retry Just Us' : active ? 'Resume routine bells' : 'Just Us: pause routine bells until Home is quiet for 30 minutes';
  return <button type="button" aria-label={label} title={label} aria-pressed={failed ? undefined : !!active}
    disabled={saving} onClick={() => void sync(failed ? undefined : !active)}
    className="inline-flex items-center justify-center gap-1 min-w-10 min-h-10 text-xs rounded-full disabled:opacity-50"
    style={{ color: active ? '#ffdc81' : 'var(--bytelight-accent)', background: active ? '#312036ce' : undefined, paddingInline: 8 }}>
    <Icon size={16} aria-hidden="true" />
    {failed ? 'Retry' : active ? 'Just Us' : null}
  </button>;
}
