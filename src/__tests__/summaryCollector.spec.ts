import { SummaryCollector, type ICellLike, type ISummaryRow } from '@/analytics/summaryCollector';

function makeCell(
  id: string,
  type: string,
  source: string,
  tag?: { question_id: string; role: string }
): ICellLike {
  return {
    id,
    type,
    sharedModel: { getSource: () => source, source },
    metadata: tag ? { chatsight: tag } : {},
    getMetadata: (key: string) =>
      key === 'chatsight' && tag ? tag : undefined
  };
}

describe('SummaryCollector', () => {
  it('tracks compact 8-counter summaries per question and rejects copied/moved cells', async () => {
    const posted: ISummaryRow[][] = [];
    const collector = new SummaryCollector({
      pageId: 'testpage',
      poster: async rows => {
        posted.push(rows);
      }
    });

    const prompt1 = makeCell('p1', 'markdown', '## Q1.1', {
      question_id: 'hw2_q1_1',
      role: 'prompt'
    });
    const ans1 = makeCell('a1', 'code', 'x = 1', {
      question_id: 'hw2_q1_1',
      role: 'answer'
    });
    const chk1 = makeCell('c1', 'code', 'grader.check("q1_1")', {
      question_id: 'hw2_q1_1',
      role: 'check'
    });
    const setup = makeCell('s1', 'code', 'import babypandas as bpd');
    const cells: ICellLike[] = [setup, prompt1, ans1, chk1];
    const meta = { chatsight: { version: '1' } };

    collector.resetNotebook('hw2.ipynb', cells, meta);
    expect(collector.getAvailableQuestions()).toEqual(['hw2_q1_1']);

    // Edit & run answer cell, then pass check
    collector.recordEdit(ans1, cells, meta, 900_000);
    collector.recordExecuteRequest('m1', ans1, cells, meta, 900_000);
    collector.recordExecuteReply('m1', 'ok');

    collector.recordExecuteRequest('m2', chk1, cells, meta, 900_000);
    collector.recordExecuteResult(
      'm2',
      'q1_1 results: All test cases passed!'
    );
    collector.recordExecuteReply('m2', 'ok');

    // Setup cell goes to unknown
    collector.recordExecuteRequest('m3', setup, cells, meta, 900_000);
    collector.recordExecuteReply('m3', 'error');

    // Copied cell with duplicate tag resolves to unknown
    const copy = makeCell('a1', 'code', 'x = 2', {
      question_id: 'hw2_q1_1',
      role: 'answer'
    });
    const withCopy = [setup, prompt1, copy, ans1, chk1];
    collector.recordEdit(copy, withCopy, meta, 900_000);

    // Explicit tutor confirmation vs unconfirmed
    collector.recordTutorQuery('hw2_q1_1', 900_000);
    collector.recordTutorQuery(null, 900_000);

    await collector.flush();

    expect(posted.length).toBe(1);
    const byTask = Object.fromEntries(posted[0].map(r => [r.task, r.counts]));
    expect(byTask.hw2_q1_1).toEqual([1, 2, 2, 0, 1, 1, 0, 1]);
    expect(byTask.unknown).toEqual([1, 1, 1, 1, 0, 0, 0, 1]);
    expect(collector.getPendingCount()).toBe(0);
  });

  it('stops flushing if backend reports 503 kill-switch', async () => {
    let attempts = 0;
    const collector = new SummaryCollector({
      pageId: 'p2',
      poster: async () => {
        attempts += 1;
        throw new Error('503 Service Unavailable');
      }
    });

    const cell = makeCell('c1', 'code', 'grader.check("q1_1")');
    collector.resetNotebook('hw2.ipynb', [cell], null);
    collector.recordEdit(cell, [cell], null, 900_000);

    await collector.flush();
    await collector.flush();

    expect(attempts).toBe(1);
  });
});
