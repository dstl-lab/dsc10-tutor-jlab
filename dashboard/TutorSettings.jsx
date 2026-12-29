import React, { useEffect, useState } from 'react';
import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import './tutor.css';

const axes = [
  ['length', 'Length', ['Brief', 'Short', 'Balanced', 'In depth', 'Detailed']],
  ['approach', 'Teaching', ['Ask first', 'Guide', 'Balanced', 'Hint first', 'Explain first']],
  ['examples', 'Examples', ['On request', 'Rarely', 'As needed', 'Often', 'Example first']],
  ['visuals', 'Visuals', ['Words only', 'Rarely', 'As needed', 'Often', 'Visual first']],
  ['tone', 'Tone', ['Direct', 'Neutral', 'Balanced', 'Warm', 'Encouraging']]
];
const defaults = { ...Object.fromEntries(axes.map(([key]) => [key, 2])), adaptive: false };

function Preview({ prefs }) {
  const { length, approach, examples, visuals, tone } = prefs;
  const [width, resize] = useState(3);
  const height = 60 / width;
  const ask = approach === 0;
  const intro = ['', 'Key idea — ', '', 'Let’s break it down. ', 'Let’s work through this together. '][tone];
  const lead = [
    'Which part of the bar shows the fraction — its height or its area?',
    'What happens to the height if the same area spreads over a wider bin?',
    'The 60% is the bar’s area.',
    'Start with the area, then divide by the width.',
    'Density is the fraction per unit of width.'
  ][approach];
  const more = [
    '', 'Area = width × height.',
    'Divide the area by the bin width to get the height.',
    'Divide the area by the bin width. A wider bin spreads the same fraction across more units.',
    'Read the bin edges, subtract to find the width, then divide the fraction by that width. Doubling the width halves the height.'
  ][length];
  const sample = ['', '', '', 'For example, 40% over 2 units gives 20% per unit.',
    'Imagine 30% over 3 units. That’s 10% per unit.'][examples];
  const chart = !ask && visuals >= 2 && (
    <div className="ts-figure">
      <div className="ts-plot" role="img" aria-label={'60 percent area, width '+width+', height '+height+' percent per unit'}>
        <div style={{width: width * 20 + '%', height: height * 3 + '%'}}>60%</div>
      </div>
      <div className="ts-math">60% ÷ {width} = {height}% per unit</div>
      {visuals > 2 && <label>Width
        <input type="range" min="2" max="5" aria-label="Preview bin width"
          style={{"--fill": (width - 2) * 100 / 3 + "%"}} value={width} onChange={e => resize(Number(e.target.value))} />
        {width}
      </label>}
    </div>
  );
  return <div className="ts-preview">
    <small><Sparkles /> Sample reply</small>
    <h3>Why isn’t 60% the height of this density bar?</h3>
    {visuals === 4 && chart}
    <div aria-live="polite">
      {!ask && examples === 4 && <p>{sample}</p>}
      <p>{intro}{lead} {!ask && more}</p>
      {!ask && examples === 3 && <p>{sample}</p>}
      {!ask && examples === 1 && <small>Examples only when needed</small>}
      {!ask && visuals === 1 && <small>Visuals only when needed</small>}
      {ask && <small>One question, then a pause</small>}
    </div>
    {visuals !== 4 && chart}
  </div>;
}

export default function TutorSettings({ headers, demo = false }) {
  const [prefs, set] = useState(demo ? defaults : null);
  const [status, show] = useState('');
  const [busy, lock] = useState(false);

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    fetch('../preferences', { headers: headers(), cache: 'no-store', signal: controller.signal })
      .then(r => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => show('Tutor settings unavailable.'));
    return () => controller.abort();
  }, [headers, demo]);

  function edit(next) {
    set(next);
    show(demo ? '' : 'Unsaved');
  }

  async function save() {
    lock(true);
    show('Saving…');
    try {
      const r = await fetch('../preferences', {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify(prefs)
      });
      if (!r.ok) throw Error();
      set(await r.json());
      show('Saved');
    } catch {
      show('Couldn’t save. Try again.');
    } finally {
      lock(false);
    }
  }

  if (!prefs) return <p role="status">{status || 'Loading…'}</p>;
  return <div className="ts">
    <div className="ts-layout">
      <div>
        {axes.map(([key, title, labels]) => {
          const value = prefs[key];
          return <div className="ts-axis" key={key}>
            <div className="flex"><b>{title}</b><span>{labels[value]}</span></div>
            <input type="range" min="0" max="4" step="1" value={value}
              aria-label={title} aria-valuetext={labels[value]} disabled={busy}
              style={{'--fill': value * 25 + '%'}}
              onChange={e => edit({ ...prefs, [key]: Number(e.target.value) })} />
            <div className="flex"><small>{labels[0]}</small><small>{labels[4]}</small></div>
          </div>;
        })}
        <label className="flex ts-memory">Use practice history
          <input type="checkbox" checked={prefs.adaptive} disabled={busy}
            onChange={e => edit({ ...prefs, adaptive: e.target.checked })} />
        </label>
        {prefs.adaptive && <small>{prefs.approach === 2
          ? 'Two misses can trigger a guiding question on a matching HW2 topic.'
          : 'Choose Balanced teaching to allow history-based hints.'}</small>}
      </div>
      <Preview prefs={prefs} />
    </div>
    <div className="flex ts-end">
      <button disabled={busy} onClick={() => edit(defaults)}><RotateCcw />Reset</button>
      {demo ? <small><SlidersHorizontal /> Preview only</small> : <div className="flex">
        <small role="status">{status}</small>
        <button className="ts-save" disabled={busy} onClick={save}>Save</button>
      </div>}
    </div>
  </div>;
}
