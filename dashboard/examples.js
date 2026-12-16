// Each pair practices the same Quiz 2A skill with different inputs.
export function example(q, solo) {
  const make = (prompt, choices, answer, hint, explanation) => ({
    prompt,
    choices,
    answer,
    hint,
    explanation
  });
  switch (q) {
    case 0:
      if (solo) return;
      return make(
        'Define f(x) to return x + 2. Apply f to every value of [1, 4, 6]. What do you get?',
        ['[1, 4, 6]', '[2, 8, 12]', '[3, 6, 8]', '[1, 6, 8]'],
        2,
        'Call f once on each value.',
        'Add two to each entry to get [3, 6, 8].'
      );
    case 1:
      return solo
        ? make(
            'The rows are (A, 2), (B, 4), (A, 8), (B, 10). Take positions 0, 1 and 3, then plot the group means. How high is B?',
            ['4', '6', '7', '10'],
            2,
            'Positions start at zero. Keep only selected B rows.',
            'B has values 4 and 10. Their average is 7.'
          )
        : make(
            'The rows are (A, 4), (B, 3), (A, 8). A bar chart shows the mean for each group. How high is A?',
            ['4', '6', '8', '12'],
            1,
            'Group A has two observations.',
            'The mean is (4 + 8) ÷ 2 = 6.'
          );
    case 2:
      return make(
        'Group the rows (A, red), (A, red), (B, blue), (A, blue)' +
          (solo ? ', (B, red)' : '') +
          ' by both columns. How many groups are there?',
        ['2', '3', '4', '5'],
        solo ? 2 : 1,
        'Count distinct pairs.',
        'The repeated (A, red) pair counts only once.'
      );
    case 3:
      return make(
        'An inner merge matches left keys A, A, B, C with right keys ' +
          (solo ? 'B, C' : 'A, B') +
          '. How many rows result?',
        ['2', '3', '4', '6'],
        solo ? 0 : 1,
        'For each left row, count matching right rows.',
        solo ? 'Only B and C match.' : 'Both A rows and the B row match.'
      );
    case 6:
      return make(
        'All other bars together cover ' +
          (solo ? '60%' : '70%') +
          ' of the data. The remaining bin is 2 units wide. What is its density?',
        ['10%', '15%', '20%', '30%'],
        solo ? 2 : 1,
        'Subtract the known area from 100%, then divide by width.',
        solo ? '40% ÷ 2 = 20% per unit.' : '30% ÷ 2 = 15% per unit.'
      );
    case 7:
      return make(
        'A histogram represents 200 locations. A bin of width ' +
          (solo ? 4 : 2) +
          ' has density 5% per unit. How many locations are in the bin?',
        ['5', '10', '20', '40'],
        solo ? 3 : 2,
        'Multiply width by density to find the fraction, then multiply by 200.',
        solo ? '4 × 5% × 200 = 40.' : '2 × 5% × 200 = 20.'
      );
  }
}
