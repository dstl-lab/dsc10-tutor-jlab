import bank from './bank.json';
export const practiceTopics = [
  ['study-design', 'Sampling and distributions', 1],
  ['expressions', 'Expressions', 2],
  ['arrays', 'Arrays', 3],
  ['indexing', 'Table indexing', 4],
  ['filtering', 'Filtering rows', 5],
  ['aggregation', 'Grouping', 5],
  ['visualization', 'Choosing a plot', 6],
  ['histograms', 'Density histograms', 7],
  ['functions', 'Applying functions', 8],
  ['merging', 'Merging tables', 9],
  ['iteration', 'Conditionals and iteration', 10],
  ['probability', 'Probability', 11],
  ['simulation', 'Simulation', 12],
  ['sampling', 'Random samples', 13],
  ['bootstrap', 'Bootstrapping', 14],
  ['intervals', 'Confidence and spread', 15],
  ['standardization', 'Standard units', 16],
  ['clt', 'Central limit theorem', 17],
  ['sample-size', 'Sample size', 18],
  ['hypotheses', 'Hypotheses', 19],
  ['tvd', 'Total variation distance', 20],
  ['test-decisions', 'P-values', 21],
  ['permutation', 'Permutation tests', 22],
  ['correlation', 'Correlation', 23],
  ['regression', 'Regression', 24],
  ['residuals', 'Residuals', 25]
].map(([id, label, lecture]) => ({ id, label, lecture }));
export function questionFor(t, q, solo, previous, width) {
  const all = bank[t];
  const start = { 2: 2, 3: 2, 4: 0, 5: 0, 6: 2, 7: 4 }[q] ?? 0;
  const pool = q >= 0 ? all.slice(start, start + 2) : all;
  if (width) return all[2];
  const i = pool.findIndex((p) => p.id === previous);
  return pool[i < 0 ? (solo ? 1 : 0) : (i + 1) % pool.length];
}

export const hints = {
  'study-design':
    'Distinguish a possible outcome from its observed frequency. How was the sample drawn?',
  expressions:
    'Work from the innermost parentheses out. Track the value and type at each step.',
  arrays: 'Trace each operation and check the type of the resulting array.',
  indexing:
    'Distinguish the row label from its position. Check whether labels are unique.',
  filtering: 'Follow the Boolean mask and count the rows that remain.',
  aggregation: 'Identify what makes a group unique before counting its rows.',
  visualization:
    'Which variables are numerical, and which describe categories?',
  histograms:
    'Area equals width times height. Check the bin boundaries and the total number of observations.',
  functions: 'Trace one input through the function. What does it return?',
  merging:
    'Count matches per key, then multiply the two row counts for each shared key.',
  iteration: 'Trace each branch in order and note where the function returns.',
  probability: 'List the equally likely outcomes that meet the condition.',
  simulation: 'Which outcomes can repeat, and what probabilities do you know?',
  sampling: 'Check what is fixed and what changes when you sample again.',
  bootstrap: 'Think about the distribution of a statistic over resamples.',
  intervals: 'Check how the interval or measure of spread is constructed.',
  standardization: 'Measure distances from the mean in standard deviations.',
  clt: 'Use the standard error of a sample mean, not the spread of individuals.',
  'sample-size':
    'Interval width scales with the standard deviation and inversely with the square root of the sample size.',
  hypotheses: 'Check the direction of the alternative hypothesis.',
  tvd: 'Convert counts to proportions before comparing each category.',
  'test-decisions':
    'Start with the null model. What would count as evidence against it?',
  permutation:
    'Which labels would be exchangeable if there were no association?',
  correlation: 'Consider how changing units affects standardized values.',
  regression: 'Find the prediction in standard units, then convert back.',
  residuals: 'Residual = actual minus predicted. Keep track of the sign.'
};
// Anchor IDs in the Fall 2026 lecture notebooks. Topics can span lectures.
const sections = {
  expressions: 'Variables-and-assignment-statements',
  arrays: 'Means-and-medians',
  indexing: 'DataFrames',
  filtering: 'How-do-we-query-a-DataFrame?',
  aggregation: 'Using-.groupby-in-general',
  visualization: 'Scatter-plots',
  histograms: 'Density-histograms',
  functions: 'Applying-functions-to-DataFrames',
  merging: '.merge',
  iteration: 'Conditionals',
  simulation: 'Simulations',
  sampling: 'Sampling-strategies',
  bootstrap: 'Bootstrapping',
  intervals: 'Interpreting-confidence-intervals',
  standardization: 'Standard-units',
  clt: 'The-Central-Limit-Theorem',
  'sample-size': 'Our-strategy',
  hypotheses: 'Choosing-a-test-statistic',
  tvd: 'Statistic:-Total-Variation-Distance',
  'test-decisions': 'Calculating-the-p-value',
  permutation: 'Permutation-testing',
  correlation: 'Correlation',
  regression: 'The-regression-line-in-original-units',
  residuals: 'Residuals'
};
export function resources(topic, p) {
  const lecture = p.id === '18.1' ? 12 : Number(p.id.slice(0, 2)),
    num = String(lecture).padStart(2, '0');
  const specific = {
    '06.11': 'Bar-charts',
    '09.26': 'Grouping-on-multiple-columns',
    '09.42': 'Grouping-on-multiple-columns',
    15.4: 'Standard-deviation',
    17.17: 'The-Central-Limit-Theorem',
    18.17: 'The-Central-Limit-Theorem',
    18.1: 'Simulations',
    '21.11:2': 'Statistic:-Total-Variation-Distance',
    '20.16:2': 'p-values',
    13.13: 'Sampling-strategies',
    13.7: 'Probability-distributions'
  };
  const anchor = specific[p.id] || sections[topic.id];
  return {
    lecture,
    source:
      lecture === 11
        ? p.url
        : 'https://dsc10.com/resources/lectures/lec' +
          num +
          '/lec' +
          num +
          '.html' +
          (anchor ? '#' + anchor : '')
  };
}
