// Primary practice topic per documented HW2 question (see links.ts).
// A composite problem is counted once. Do not guess from nearby cells.
const topics = {
  '1.6': 'aggregation',
  '1.8': 'functions',
  '2.1': 'functions',
  '2.3': 'aggregation',
  '2.4': 'visualization',
  '3.2': 'functions',
  '3.4': 'functions',
  '3.7': 'filtering',
  '4.1': 'histograms',
  '4.2': 'histograms',
  '4.3': 'histograms'
};

// Rebuild from saved counters on load. Never append activity to scored attempts.
export function homeworkByTopic(hw) {
  const byTopic = {};
  for (const [id, topic] of Object.entries(topics)) {
    const row = hw?.['hw2_q' + id.replace('.', '_')];
    if (!Array.isArray(row) || row.length !== 8 ||
        !row.every(n => Number.isSafeInteger(n) && n >= 0) || !row.some(Boolean)) continue;
    const [edits, runs, , , checks, passed, failed, queries] = row;
    const entry = byTopic[topic] ??= { questions: [], queries: 0 };
    entry.questions.push({ id, edits, runs, checks, passed, failed, queries });
    entry.queries += queries;
  }
  return byTopic;
}

export function homeworkReview(bank, records, homework) {
  let best;
  for (const [t, entry] of Object.entries(homework)) {
    if (!bank[t] || records[t]) continue;
    for (const q of entry.questions) {
      // Counters don't establish whether a pass came before or after a failure.
      const priority = q.failed && !q.passed ? 3 : q.queries ? 2 : 1;
      if (!best || priority > best.priority) {
        const source = 'HW2 · Q' + q.id;
        const reason = priority === 3 ? source + ' · Failed check'
          : priority === 2 ? source + ' · Asked the tutor' : source;
        best = { t, reason, priority };
      }
    }
  }
  if (best) return { t: best.t, reason: best.reason };
}
