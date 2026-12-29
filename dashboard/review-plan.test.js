import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { grade, nextReview, nextRecord } from './review-plan.js';

const bank = JSON.parse(
  fs.readFileSync(new URL('./bank.json', import.meta.url))
);
const day = 86400000;
test('Review uses attempts, ignores absent results and respects time', () => {
  assert.equal(nextReview(bank, {}, {}).t, 'histograms');
  const r = { histograms: nextRecord(null, '07.32:1', 0, 100) };
  assert.equal(nextReview(bank, r, {}, 100).t, 'histograms');
  r.histograms = nextRecord(r.histograms, '07.32:3', 1, 200);
  assert.equal(nextReview(bank, r, {}, 201).t, 'visualization');
  assert.equal(nextReview(bank, r, {}, 200 + day).t, 'histograms');
  for (const wait of [2, 4, 7, 7]) {
    r.histograms = nextRecord(r.histograms, '07.32:1', 2, 300);
    assert.equal(r.histograms.due, 300 + wait * day);
  }
  assert.equal(nextRecord(r.histograms, '07.32:1', 0, 400).streak, 0);
});
test('Exact option sets, numeric inputs, fractions and unscored writing', () => {
  const multi = bank.filtering[1];
  assert.equal(grade(multi, [4, 0], ''), true);
  assert.equal(grade(multi, [0], ''), false);
  assert.equal(grade(multi, [], ''), null);
  assert.equal(grade(bank.probability[0], [], '2 / 3'), true);
  assert.equal(grade(bank.probability[0], [], '2/0'), 'invalid');
  assert.equal(grade(bank.histograms[0], [], '   '), null);
  assert.equal(grade(bank['sample-size'][1], [], '10,000'), true);
  assert.equal(grade(bank.simulation[1], [], 'code'), null);
});
test('All published items have local figures, source links and consistent response keys', () => {
  const items = Object.values(bank).flat();
  assert.equal(new Set(items.map((x) => x.id)).size, items.length);
  for (const item of items) {
    assert.match(
      item.url,
      /^https:\/\/practice\.dsc10\.com\/lectures\/lec\d+\/index.html#problem-/
    );
    assert.ok(item.source && item.solution && item.body);
    for (const fragment of [
      item.body,
      item.solution,
      item.context,
      ...item.choices
    ]) {
      assert.doesNotMatch(
        fragment,
        /<(?:script|iframe|object|style|form|svg|embed)\b|\son\w+\s*=|javascript:/i
      );
      for (const [, file] of fragment.matchAll(
        /<img src="\.\/practice\/([\w.]+)"/g
      ))
        assert.ok(
          fs.existsSync(new URL('./public/practice/' + file, import.meta.url))
        );
    }
    if (item.choices.length) {
      assert.ok(item.answer.length);
      assert.ok(item.answer.every((i) => item.choices[i]));
      assert.equal(grade(item, item.answer, ''), true);
    }
  }
});

test('Tutor cache references resolve to existing problems', () => {
  const load = name => JSON.parse(fs.readFileSync(new URL('../dsc10_tutor_jlab_backend/data/'+name+'_problems.json',import.meta.url)));
  const cache = new Map([...Object.values(load('lecture')).flat(),...load('exam')].map(item=>[item.id,item]));
  for(const row of Object.values(bank).flat().filter(row=>row.cacheId)){
    const match=cache.get(row.cacheId)
    assert.ok(match?.text,row.id);
    const normalize=text=>text.replace(/<[^>]*>/g,'').replace(/Problem \d+(\.\d+)?/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    assert.ok(normalize(row.body).includes(normalize(match.text).slice(0,24)),row.id);
  }
})

import { homeworkByTopic } from './homework.js';

test('HW2 groups documented questions once and ignores unassigned activity', () => {
  const counts = [2, 1, 1, 0, 1, 1, 0, 1];
  const hw = homeworkByTopic({
    hw2_q1_8: counts, hw2_q3_2: counts, unknown: counts, check_all: counts,
    hw2_q9_9: counts, hw3_q1_8: counts, hw2_q2_3: Array(8).fill(0)
  });
  assert.deepEqual(Object.keys(hw), ['functions']);
  assert.equal(hw.functions.queries, 2);
  assert.deepEqual(hw.functions.questions.map(q => q.id), ['1.8', '3.2']);
  assert.equal(hw.functions.questions[0].edits, 2);
  assert.equal(nextReview(bank, {}, hw).reason, 'HW2 · Q1.8 · Asked the tutor');
});

test('Due practice comes first. Tutor use never changes practice scores', () => {
  const hw = homeworkByTopic({
    hw2_q2_4: [1, 1, 1, 0, 0, 0, 0, 0],
    hw2_q3_2: [1, 1, 1, 0, 2, 1, 1, 2],
    hw2_q1_6: [0, 1, 1, 0, 1, 0, 1, 0]
  });
  const records = {};
  assert.equal(nextReview(bank, records, hw).t, 'aggregation');
  assert.deepEqual(records, {});
  records.aggregation = nextRecord(null, '05.19', 2, 100);
  assert.equal(nextReview(bank, records, hw, 101).t, 'functions');
  assert.equal(nextReview(bank, records, hw, 101).reason, 'HW2 · Q3.2 · Asked the tutor');
  assert.equal(records.aggregation.score, 2);
  records.clt = nextRecord(null, '18.17', 0, 100);
  assert.equal(nextReview(bank, records, hw, 101).t, 'clt');
});
