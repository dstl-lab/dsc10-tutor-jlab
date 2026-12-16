import { requestAPI } from '@/api';
import { isAutograderExecution } from '@/utils/autograderDetector';

export type CounterTuple = [
  number, // 0: edits
  number, // 1: runs
  number, // 2: finished
  number, // 3: errors
  number, // 4: checks
  number, // 5: passed
  number, // 6: failed
  number // 7: queries
];

export interface IChatsightCellTag {
  question_id: string;
  role: 'prompt' | 'answer' | 'check' | string;
}

export interface ICellLike {
  id?: string;
  type?: string;
  sharedModel?: {
    getSource?: () => string;
    source?: string | string[];
  };
  getMetadata?: (key: string) => unknown;
  metadata?: Record<string, unknown>;
}

export interface ISummaryRow {
  slot: number;
  notebook: string;
  task: string;
  page: string;
  counts: CounterTuple;
}

export type SummaryPoster = (rows: ISummaryRow[]) => Promise<unknown>;

interface IManifestEntry {
  question_id: string;
  role: string;
  index: number;
  prompt: string;
}

interface IPendingExecution {
  bucketKey: string;
  checkId: string | null;
  grade: 5 | 6 | null;
}

const SLOT_MS = 900_000;
const MAX_PENDING_EXECUTIONS = 256;
const MAX_BATCH_ROWS = 64;

function randomPageId(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function sanitizeIdentifier(raw: string, fallback = 'unknown'): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9._:/-]+/g, '_');
  if (!cleaned) {
    return fallback;
  }
  return cleaned.slice(0, 64);
}

function getCellTag(
  cell: ICellLike | null | undefined
): IChatsightCellTag | null {
  if (!cell) {
    return null;
  }
  const raw =
    typeof cell.getMetadata === 'function'
      ? cell.getMetadata('chatsight')
      : cell.metadata?.chatsight;
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const tag = raw as Record<string, unknown>;
  if (
    typeof tag.question_id !== 'string' ||
    typeof tag.role !== 'string' ||
    !tag.question_id ||
    !tag.role
  ) {
    return null;
  }
  return {
    question_id: tag.question_id,
    role: tag.role
  };
}

function getCellSource(cell: ICellLike | null | undefined): string {
  if (!cell?.sharedModel) {
    return '';
  }
  if (typeof cell.sharedModel.getSource === 'function') {
    return cell.sharedModel.getSource();
  }
  const src = cell.sharedModel.source;
  if (Array.isArray(src)) {
    return src.join('');
  }
  return typeof src === 'string' ? src : '';
}

function getGraderShortId(questionId: string): string {
  const marker = '_q';
  const idx = questionId.indexOf(marker);
  if (idx >= 0) {
    return questionId.slice(idx + 1);
  }
  return questionId;
}

async function defaultSummaryPoster(rows: ISummaryRow[]): Promise<void> {
  await requestAPI('chatsight/summaries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows })
  });
}

export class SummaryCollector {
  private readonly pageId: string;
  private notebookKey = 'unknown';
  private notebookVersion: string | null = null;
  private manifest = new Map<string, IManifestEntry>();
  private questions = new Set<string>();
  private buckets = new Map<string, ISummaryRow>();
  private dirtyKeys = new Set<string>();
  private pending = new Map<string, IPendingExecution>();
  private disabled = false;
  private flushing = false;
  private poster: SummaryPoster;

  constructor(options: { pageId?: string; poster?: SummaryPoster } = {}) {
    this.pageId = sanitizeIdentifier(options.pageId || randomPageId(), 'page');
    this.poster = options.poster ?? defaultSummaryPoster;
  }

  public setPoster(poster: SummaryPoster): void {
    this.poster = poster;
  }

  public resetNotebook(
    notebookName: string,
    cells: ICellLike[],
    notebookMeta?: Record<string, unknown> | null
  ): void {
    this.notebookKey = sanitizeIdentifier(
      notebookName.split('/').pop() || notebookName || 'unknown'
    );
    this.manifest.clear();
    this.questions.clear();
    this.pending.clear();

    const chatsightMeta = notebookMeta?.chatsight as
      | Record<string, unknown>
      | undefined;
    this.notebookVersion =
      typeof chatsightMeta?.version === 'string' ? chatsightMeta.version : null;

    if (this.notebookVersion) {
      let currentPrompt = '';
      cells.forEach((cell, index) => {
        const tag = getCellTag(cell);
        const id = cell.id;
        if (!tag || !id) {
          return;
        }
        if (tag.role === 'prompt') {
          currentPrompt = id;
        }
        this.manifest.set(id, {
          question_id: tag.question_id,
          role: tag.role,
          index,
          prompt: currentPrompt
        });
        this.questions.add(sanitizeIdentifier(tag.question_id));
      });
    }

    // Fallback when untagged: include explicit grader.check(...) question IDs.
    if (!this.notebookVersion) {
      cells.forEach(cell => {
        if (cell.type !== 'code') {
          return;
        }
        const det = isAutograderExecution(cell as never);
        if (det.isGrader && det.graderId && det.graderId !== 'check_all') {
          this.questions.add(sanitizeIdentifier(det.graderId));
        }
      });
    }
  }

  public getAvailableQuestions(): string[] {
    return Array.from(this.questions);
  }

  public resolveQuestion(
    cell: ICellLike | null | undefined,
    cells: ICellLike[],
    notebookMeta?: Record<string, unknown> | null
  ): { questionId: string | null; checkId: string | null } {
    if (!cell) {
      return { questionId: null, checkId: null };
    }

    if (this.notebookVersion && this.manifest.size > 0) {
      const currentVersion = (
        notebookMeta?.chatsight as Record<string, unknown> | undefined
      )?.version;
      if (currentVersion !== this.notebookVersion) {
        return { questionId: null, checkId: null };
      }

      const tag = getCellTag(cell);
      const cellId = cell.id;
      const expected = cellId ? this.manifest.get(cellId) : undefined;
      if (
        !tag ||
        !cellId ||
        !expected ||
        tag.question_id !== expected.question_id ||
        tag.role !== expected.role
      ) {
        return { questionId: null, checkId: null };
      }

      const idx = cells.indexOf(cell);
      if (idx < 0 || cells.filter(c => c.id === cellId).length !== 1) {
        return { questionId: null, checkId: null };
      }

      const hasOrderConflict = cells.some((other, otherIdx) => {
        const otherPos = other.id
          ? this.manifest.get(other.id)?.index
          : undefined;
        if (otherPos === undefined) {
          return false;
        }
        return otherIdx < idx
          ? otherPos > expected.index
          : otherIdx > idx && otherPos < expected.index;
      });
      if (hasOrderConflict) {
        return { questionId: null, checkId: null };
      }

      if (expected.role !== 'prompt') {
        const promptAlive = cells.some(c => {
          if (c.id !== expected.prompt) {
            return false;
          }
          const promptTag = getCellTag(c);
          return (
            promptTag?.question_id === tag.question_id &&
            promptTag?.role === 'prompt'
          );
        });
        if (!promptAlive) {
          return { questionId: null, checkId: null };
        }
      }

      if (expected.role === 'check') {
        const shortId = getGraderShortId(tag.question_id);
        const trimmed = getCellSource(cell).trim();
        const single = `grader.check('${shortId}')`;
        const dbl = `grader.check("${shortId}")`;
        if (trimmed !== single && trimmed !== dbl) {
          return { questionId: null, checkId: null };
        }
        return {
          questionId: sanitizeIdentifier(tag.question_id),
          checkId: shortId
        };
      }

      return {
        questionId: sanitizeIdentifier(tag.question_id),
        checkId: null
      };
    }

    // Fallback when notebook lacks chatsight metadata: only explicit grader checks get an ID.
    const det = isAutograderExecution(cell as never);
    if (det.isGrader && det.graderId) {
      return {
        questionId: sanitizeIdentifier(det.graderId),
        checkId: det.graderId === 'check_all' ? null : det.graderId
      };
    }

    return { questionId: null, checkId: null };
  }

  private getOrCreateBucket(
    questionId: string | null,
    nowMs = Date.now()
  ): { key: string; row: ISummaryRow } {
    const slot = Math.floor(nowMs / SLOT_MS);
    const task = sanitizeIdentifier(questionId || 'unknown');
    const key = `${slot}|${this.notebookKey}|${task}|${this.pageId}`;
    let row = this.buckets.get(key);
    if (!row) {
      row = {
        slot,
        notebook: this.notebookKey,
        task,
        page: this.pageId,
        counts: [0, 0, 0, 0, 0, 0, 0, 0]
      };
      this.buckets.set(key, row);
    }
    return { key, row };
  }

  private markDirty(key: string): void {
    this.dirtyKeys.add(key);
  }

  public recordEdit(
    cell: ICellLike | null | undefined,
    cells: ICellLike[],
    notebookMeta?: Record<string, unknown> | null,
    nowMs = Date.now()
  ): void {
    const { questionId } = this.resolveQuestion(cell, cells, notebookMeta);
    const { key, row } = this.getOrCreateBucket(questionId, nowMs);
    row.counts[0] += 1;
    this.markDirty(key);
  }

  public recordExecuteRequest(
    msgId: string,
    cell: ICellLike | null | undefined,
    cells: ICellLike[],
    notebookMeta?: Record<string, unknown> | null,
    nowMs = Date.now()
  ): void {
    if (!msgId || this.pending.has(msgId)) {
      return;
    }
    if (this.pending.size >= MAX_PENDING_EXECUTIONS) {
      const oldest = this.pending.keys().next().value;
      if (oldest) {
        this.pending.delete(oldest);
      }
    }
    const { questionId, checkId } = this.resolveQuestion(
      cell,
      cells,
      notebookMeta
    );
    const { key, row } = this.getOrCreateBucket(questionId, nowMs);
    row.counts[1] += 1;
    this.markDirty(key);
    this.pending.set(msgId, {
      bucketKey: key,
      checkId,
      grade: null
    });
  }

  public recordExecuteResult(parentMsgId: string, plainText: string): void {
    const run = this.pending.get(parentMsgId);
    if (!run || !run.checkId) {
      return;
    }
    if (
      plainText.startsWith(`${run.checkId} results: All test cases passed!`)
    ) {
      run.grade = 5;
    } else if (
      plainText.startsWith(`${run.checkId} results:`) &&
      /Failed example:|Test case failed|❌|Trying:/.test(plainText)
    ) {
      run.grade = 6;
    }
  }

  public recordExecuteReply(parentMsgId: string, status: string): void {
    const run = this.pending.get(parentMsgId);
    if (!run) {
      return;
    }
    this.pending.delete(parentMsgId);
    const row = this.buckets.get(run.bucketKey);
    if (!row) {
      return;
    }
    row.counts[2] += 1;
    if (status === 'error') {
      row.counts[3] += 1;
    }
    if (run.checkId) {
      row.counts[4] += 1;
      if (run.grade && status === 'ok') {
        row.counts[run.grade] += 1;
      }
    }
    this.markDirty(run.bucketKey);
  }

  public recordTutorQuery(
    confirmedQuestionId: string | null,
    nowMs = Date.now()
  ): void {
    const chosen =
      confirmedQuestionId && this.questions.has(confirmedQuestionId)
        ? confirmedQuestionId
        : 'unknown';
    const { key, row } = this.getOrCreateBucket(chosen, nowMs);
    row.counts[7] += 1;
    this.markDirty(key);
  }

  public getPendingCount(): number {
    return this.pending.size;
  }

  public getSnapshot(): Record<string, CounterTuple> {
    const out: Record<string, CounterTuple> = {};
    this.buckets.forEach((row, key) => {
      out[key] = [...row.counts] as CounterTuple;
    });
    return out;
  }

  public async flush(): Promise<void> {
    if (this.disabled || this.flushing || this.dirtyKeys.size === 0) {
      return;
    }
    this.flushing = true;
    try {
      while (this.dirtyKeys.size > 0 && !this.disabled) {
        const batchKeys = Array.from(this.dirtyKeys).slice(0, MAX_BATCH_ROWS);
        const rows = batchKeys
          .map(k => this.buckets.get(k))
          .filter((r): r is ISummaryRow => Boolean(r))
          .map(r => ({
            ...r,
            counts: [...r.counts] as CounterTuple
          }));

        if (rows.length === 0) {
          batchKeys.forEach(k => this.dirtyKeys.delete(k));
          continue;
        }

        await this.poster(rows);
        batchKeys.forEach(k => this.dirtyKeys.delete(k));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('503')) {
        this.disabled = true;
      }
    } finally {
      this.flushing = false;
    }
  }
}
