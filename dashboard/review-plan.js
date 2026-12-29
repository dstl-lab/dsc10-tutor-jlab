import { homeworkReview } from './homework.js';

// Only explicit practice outcomes schedule a review. A hint by itself is not a miss.
export function nextReview(bank, records, hw, now = Date.now()) {
  const due = Object.entries(records)
    .filter(([key, r]) => bank[key] && r.due <= now)
    .sort(([, a], [, b]) => a.due - b.due);
  if (due.length) {
    const [t, r] = due[0];
    return {
      t,
      reason:
        r.score === 0
          ? 'You missed the last one.'
          : r.score === 1
            ? 'Last time you used a hint.'
            : 'Due for review.'
    };
  }
  const fromHomework = homeworkReview(bank, records, hw);
  if (fromHomework) return fromHomework;
  const recent = Object.entries(records)
    .filter(([k]) => bank[k])
    .sort(([, a], [, b]) => b.at - a.at);
  const related = {
    histograms: 'visualization',
    visualization: 'histograms',
    filtering: 'indexing',
    indexing: 'filtering',
    functions: 'iteration',
    aggregation: 'merging',
    merging: 'aggregation',
    probability: 'simulation',
    simulation: 'probability',
    sampling: 'bootstrap',
    bootstrap: 'intervals',
    intervals: 'sample-size',
    'sample-size': 'clt',
    clt: 'standardization',
    correlation: 'regression',
    regression: 'residuals',
    hypotheses: 'test-decisions',
    'test-decisions': 'permutation'
  };
  const suggestion = related[recent[0]?.[0]];
  if (suggestion && !records[suggestion])
    return { t: suggestion, reason: 'Related to your last topic.' };
  const t = ['histograms', 'functions', 'arrays', ...Object.keys(bank)].find(
    (k) => !records[k]
  );
  if (t)
    return {
      t,
      reason: ''
    };
  return { t: recent.at(-1)[0], reason: 'Your least recent topic.' };
}
export function nextRecord(previous, id, score, now = Date.now()) {
  const streak = score === 2 ? Math.min((previous?.streak || 0) + 1, 3) : 0;
  const days = score === 0 ? 0 : score === 1 ? 1 : [0, 2, 4, 7][streak];
  return { id, score, streak, at: now, due: now + days * 86400000 };
}
export function grade(problem, selected, text) {
  if (problem.mode === 'written') return null;
  if (problem.mode === 'number') {
    if (!text.trim()) return null;
    const val = text.trim().replace(/(?<=\d),(?=\d{3}(?:,|\.|$))/g, '');
    const parts = val.split('/').map((v) => v.trim());
    if (
      parts.length > 2 ||
      parts.some((v) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v))
    )
      return 'invalid';
    const n = Number(parts[0]) / Number(parts[1] ?? 1);
    return Number.isFinite(n) ? Math.abs(n - problem.answer) < 1e-9 : 'invalid';
  }
  return selected.length
    ? selected.length === problem.answer.length &&
        problem.answer.every((i) => selected.includes(i))
    : null;
}
