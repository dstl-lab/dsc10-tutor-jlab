import React, { useEffect, useState } from 'react';

export default function TutorSettings({ headers }) {
  const [prefs, set] = useState(null);
  const [status, show] = useState('');
  const [busy, lock] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('../preferences', { headers: headers(), cache: 'no-store', signal: controller.signal })
      .then(r => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => show('Tutor settings unavailable.'));
    return () => controller.abort();
  }, [headers]);

  async function save(next) {
    const previous = prefs;
    set(next);
    lock(true);
    show('Saving…');
    try {
      const r = await fetch('../preferences', {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify(next)
      });
      if (!r.ok) throw Error();
      set(await r.json());
      show('Saved');
    } catch {
      set(previous);
      show('Couldn’t save. Try again.');
    } finally {
      lock(false);
    }
  }

  return (
    <div className="tutor-settings">
      <div className="flex">
        <h3>Tutor style</h3>
        <small role="status">{status}</small>
      </div>
      {prefs && <>
        <label className="flex">
          First reply
          <select value={prefs.style} disabled={busy}
            onChange={e => save({ style: e.target.value, adaptive: false })}>
            <option value="standard">Standard</option>
            <option value="guided">Guiding question</option>
          </select>
        </label>
        {prefs.style === 'standard' && (
          <label className="flex">
            Use practice history
            <input type="checkbox" checked={prefs.adaptive} disabled={busy}
              onChange={e => save({ ...prefs, adaptive: e.target.checked })} />
          </label>
        )}
        <p>{prefs.adaptive
          ? 'After two misses, try one small step on a matching HW2 question.'
          : 'Applies to new tutor chats. Practice history is off.'}</p>
      </>}
    </div>
  );
}
