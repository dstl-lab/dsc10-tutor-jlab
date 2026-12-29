import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

function Slider({ label, value, set, min, max, suffix = '' }) {
  return (
    <label className="explore-slider">
      {label}
      <output>
        {value}
        {suffix}
      </output>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  );
}

// Two-sided normal critical values at 80%, 81%, …, 99%.
const critical = [
  1.28155, 1.31058, 1.34076, 1.3722, 1.40507, 1.43953, 1.47579, 1.5141, 1.55477,
  1.59819, 1.64485, 1.6954, 1.75069, 1.81191, 1.88079, 1.95996, 2.05375,
  2.17009, 2.32635, 2.57583
];
function sample() {
  return Array.from(
    { length: 50 },
    () =>
      Math.sqrt(-2 * Math.log(1 - Math.random())) *
      Math.cos(2 * Math.PI * Math.random())
  );
}
function Intervals() {
  const [n, setN] = useState(64),
    [level, setLevel] = useState(95);
  const [draws, resample] = useState(sample),
    [selected, select] = useState(null);
  const sd = 10 / Math.sqrt(n),
    z = critical[level - 80],
    half = sd * z;
  // Keep the same standardized draws when comparing sample sizes.
  const scale =
    46 /
    Math.max(15, 2.5 * (Math.max(...draws.map(Math.abs)) + critical.at(-1)));
  const hits = draws.filter((x) => Math.abs(x) <= z).length;
  const center = selected === null ? null : 50 + sd * draws[selected];
  return (
    <>
      <div className="experiment">
        <div className="flex">
          <strong>Explore</strong>
          <button
            className="link"
            onClick={() => {
              resample(sample());
              select(null);
            }}
          >
            <RefreshCw />
            Resample
          </button>
        </div>
        <div className="sliders">
          <Slider
            label="Confidence"
            min={80}
            max={99}
            value={level}
            set={setLevel}
            suffix="%"
          />
          <Slider label="Sample size" min={16} max={400} value={n} set={setN} />
        </div>
        <div className="interval-key">
          <span>● Sample mean</span>
          <span>━ Confidence interval</span>
          <span>│ True mean</span>
          <span>┄ Misses true mean</span>
        </div>
        <div className="width-readout">
          Width {(half * 2).toFixed(2)}
          <div style={{ width: 2 * half * scale + '%' }} />
        </div>
        <div
          className="intervals"
          role="group"
          aria-label="50 simulated confidence intervals. Use arrow keys to inspect."
          tabIndex={0}
          onKeyDown={(e) => {
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault();
              select(
                selected === null
                  ? 0
                  : Math.max(
                      0,
                      Math.min(49, selected + (e.key === 'ArrowDown' ? 1 : -1))
                    )
              );
            }
            if (e.key === 'Escape') select(null);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') select(null);
          }}
          onBlur={() => select(null)}
        >
          {draws.map((x, i) => (
            <div
              className={selected === i ? 'picked' : ''}
              key={i}
              onPointerEnter={() => select(i)}
              onClick={() => select(i)}
            >
              <i
                className={Math.abs(x) > z ? 'miss' : ''}
                style={{
                  left: 50 + (x * sd - half) * scale + '%',
                  width: 2 * half * scale + '%'
                }}
              />
            </div>
          ))}
        </div>
        <div className="interval-status" aria-live="polite">
          {center === null
            ? hits + ' of 50 cover the true mean of 50'
            : (center - half).toFixed(2) +
              ' – ' +
              (center + half).toFixed(2) +
              (Math.abs(draws[selected]) <= z
                ? ' · Covers 50'
                : ' · Misses 50')}
        </div>
        <details>
          <summary>How it works</summary>Each row simulates a sample mean from a
          normal population with mean 50 and standard deviation 10. Width = 2 ×
          critical value × 10 / √n. Resample draws 50 new means.
        </details>
      </div>
    </>
  );
}
function Merge({ left, right }) {
  const [a, setA] = useState(left),
    [b, setB] = useState(right);
  return (
    <div className="experiment">
      <b>
        One matching key · {a} × {b} = {a * b} rows
      </b>
      <div
        className="matching-pairs"
        style={{ gridTemplateColumns: 'repeat(' + b + ', 1fr)' }}
      >
        {Array.from({ length: a * b }, (_, i) => (
          <div key={i}>
            L{1 + Math.floor(i / b)} × R{1 + (i % b)}
          </div>
        ))}
      </div>
      <div className="sliders">
        <Slider label="Left rows" min={1} max={4} value={a} set={setA} />
        <Slider label="Right rows" min={1} max={4} value={b} set={setB} />
      </div>
    </div>
  );
}
function Bins({ pooled }) {
  const [included, set] = useState([true, true]);
  const groups = pooled
    ? [
        ['Public', 90],
        ['Private', 20]
      ]
    : [
        ['40–80 min', 27],
        ['80–160 min', 23]
      ];
  const counts = groups.map(([, v], i) => (included[i] ? v : 0));
  const n = counts[0] + counts[1];
  return (
    <div className="experiment">
      <div className="flex">
        <strong>{n} questions</strong>
        {pooled ? n + ' ÷ 400 ÷ 20 = ' + n / 8000 : n + ' of 100'}
      </div>
      <div className="segments">
        {counts.map((x, i) => (
          <i key={i} style={{ width: (x / (pooled ? 110 : 50)) * 100 + '%' }} />
        ))}
      </div>
      <div className="flex">
        {groups.map(([label, value], i) => (
          <button
            key={label}
            aria-pressed={included[i]}
            onClick={() => set(included.map((v, j) => (i === j ? !v : v)))}
          >
            {included[i] ? '✓' : '○'} {label} · {value}
          </button>
        ))}
      </div>
    </div>
  );
}
function SamplePlan({ small }) {
  const target = small ? 0.01 : 0.08;
  const [n, set] = useState(small ? 10000 : 625);
  const w = ((small ? 0.5 : 1) * 2) / Math.sqrt(n);
  return (
    <div className="experiment">
      <div className="flex">
        <strong>Width {+w.toFixed(5)}</strong>
        {w <= target ? '✓ Within target' : 'Too wide'}
      </div>
      <div className="width-readout">
        <div style={{ width: (45 * w) / target + '%' }} />
      </div>
      <Slider
        label="Sample size"
        min={small ? 2500 : 150}
        max={small ? 20000 : 1250}
        value={n}
        set={set}
      />
    </div>
  );
}
function Units() {
  const [inches, toggle] = useState(true);
  return (
    <div className="experiment">
      <div className="flex">
        <strong>Same trees · Same sample</strong>
        <button className="link" onClick={() => toggle(!inches)}>
          {inches ? 'Use feet' : 'Use inches'}
        </button>
      </div>
      <div className="width-readout">
        {inches ? '12W inches' : 'W feet'}
        <div style={{ width: '70%' }} />
      </div>
      <details>
        <summary>Explore confidence and sample size</summary>
        <Intervals />
      </details>
    </div>
  );
}
export default function PracticeVisuals({ id }) {
  switch (id) {
    case '07.32:1':
      return <Bins pooled={false} />;
    case '07.32:3':
      return <Bins pooled />;
    case '09.18':
      return <Merge left={2} right={3} />;
    case '18.10':
      return <Units />;
    case '18.2:1':
    case '18.13':
      return <SamplePlan small={id === '18.13'} />;
    case '17.17':
    case '17.10':
      return <Intervals />;
    case '21.11:1':
    case '21.13':
      return <Distance solo={id === '21.13'} />;
    case '20.16:2':
      return <Decision />;
    case '18.17':
      return <StandardError />;
    default:
      return null;
  }
}
function Distance({ solo }) {
  const expected = solo ? [10, 70, 10, 10] : [35, 35, 30];
  const observed = solo ? [55, 15, 15, 15] : [40, 30, 30];
  const [mix, change] = useState(100);
  const values = expected.map((x, i) => x + ((observed[i] - x) * mix) / 100);
  const tvd =
    values.reduce((sum, x, i) => sum + Math.abs(x - expected[i]), 0) / 200;
  return (
    <div className="experiment">
      <div className="flex">
        <b>TVD {+tvd.toFixed(3)}</b>
        {solo ? 'Jack vs. Eric' : 'Null vs. observed'}
      </div>
      {expected.map((x, i) => (
        <div className="distance" key={i}>
          {String.fromCharCode(65 + i)}
          <div>
            <i style={{ width: x + '%' }} />
            <i style={{ width: values[i] + '%' }} />
          </div>
          {x}% → {+values[i].toFixed(1)}%
        </div>
      ))}
      <Slider
        label={solo ? 'Move from Jack to Eric' : 'Move from null to observed'}
        min={0}
        max={100}
        value={mix}
        set={change}
        suffix="%"
      />
    </div>
  );
}

function Decision() {
  const [cutoff, change] = useState(5);
  const p = 0.03;
  return (
    <div className="experiment">
      <div className="flex">
        <b>p = {p}</b>
        {p <= cutoff / 100 ? 'Reject the null' : 'Fail to reject the null'}
      </div>
      <div className="decision-scale">
        <div style={{ width: cutoff * 5 + '%' }} />
        <i style={{ left: p * 500 + '%' }} />
      </div>
      <Slider
        label="Significance cutoff"
        min={1}
        max={20}
        value={cutoff}
        set={change}
        suffix="%"
      />
    </div>
  );
}

function StandardError() {
  const [n, change] = useState(100);
  const sigma = 15;
  const se = sigma / Math.sqrt(n);
  return (
    <div className="experiment">
      <div className="flex">
        <b>Standard error {+se.toFixed(2)}</b>
        {sigma} ÷ √{n}
      </div>
      <div className="width-readout">
        <div style={{ width: 400 / Math.sqrt(n) + '%' }} />
      </div>
      <Slider label="Sample size" min={16} max={256} value={n} set={change} />
    </div>
  );
}
