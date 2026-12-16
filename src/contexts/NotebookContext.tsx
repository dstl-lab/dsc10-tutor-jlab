/**
 * Provides a React context to track the notebook state (e.g. currently opened
 * notebook file, select cell, etc.).
 *
 * See the INotebookTracker interface in @jupyterlab/notebook for reference.
 *
 * In components, use the useNotebook hook to get the notebook state.
 */

import * as React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import { CommandRegistry } from '@lumino/commands';
import { SummaryCollector, type ICellLike } from '@/analytics/summaryCollector';
import {
  buildStructuredContext,
  sanitizeNotebook,
  type IActiveCellInfo,
  type ISanitizedNotebook,
  type IStructuredContext
} from '@/utils/notebookSanitizer';
import { INotebookTracker, NotebookActions } from '@jupyterlab/notebook';
import {
  isAutograderExecution,
  parseGraderOutput
} from '@/utils/autograderDetector';
import { logAutograderEvent } from '@/utils/autograderLogger';

export interface INotebookContext {
  notebookName: string;
  notebookPath: string;
  activeCellIndex: number;
  availableQuestions: string[];
  suggestedQuestion: string | null;

  getNotebookJson: () => string;
  getSanitizedNotebook: () => ISanitizedNotebook;
  getStructuredContext: () => IStructuredContext | null;
  getActiveCellInfo: () => IActiveCellInfo | null;
  getNearestMarkdownCell: () => { cellIndex: number; text: string } | null;
  recordTutorQuery: (confirmedQuestionId: string | null) => void;
  flushSummaries: () => Promise<void>;
  insertCodeBelowActiveCell?: (code: string) => void;
  commands?: CommandRegistry;
}

const NotebookContext = createContext<INotebookContext | null>(null);

interface INotebookProviderProps {
  children: React.ReactNode;
  notebookTracker: INotebookTracker;
  commands?: CommandRegistry;
}

export function NotebookProvider({
  children,
  notebookTracker,
  commands
}: INotebookProviderProps) {
  const summaryCollector = useMemo(() => new SummaryCollector(), []);
  const [availableQuestions, setAvailableQuestions] = useState<string[]>([]);
  const [suggestedQuestion, setSuggestedQuestion] = useState<string | null>(
    null
  );

  const [contextValue, setContextValue] = useState<
    Omit<
      INotebookContext,
      | 'availableQuestions'
      | 'suggestedQuestion'
      | 'getNotebookJson'
      | 'getSanitizedNotebook'
      | 'getStructuredContext'
      | 'getActiveCellInfo'
      | 'getNearestMarkdownCell'
      | 'recordTutorQuery'
      | 'flushSummaries'
    >
  >({
    notebookName: '',
    notebookPath: '',
    activeCellIndex: -1
  });

  const getSelectedCellIndex = useCallback((): number => {
    const panel = notebookTracker.currentWidget;
    if (!panel) {
      return -1;
    }

    const notebook = panel.content;
    return notebook?.activeCellIndex ?? -1;
  }, [notebookTracker]);

  const getTrackerState = useCallback((): {
    notebookName: string;
    notebookPath: string;
    activeCellIndex: number;
  } => {
    const panel = notebookTracker.currentWidget;
    const notebookName = panel?.title?.label ?? '';
    const notebookPath = panel?.context?.path ?? '';
    const activeCellIndex = getSelectedCellIndex();

    return { notebookName, notebookPath, activeCellIndex };
  }, [notebookTracker, getSelectedCellIndex]);

  const getFullNotebook = useCallback(() => {
    const model = notebookTracker.currentWidget?.content?.model;
    if (!model?.toJSON) {
      return null;
    }

    return {
      notebookName: notebookTracker.currentWidget?.title?.label ?? '',
      ...(model.toJSON() as Record<string, any>)
    };
  }, [notebookTracker]);

  const getNotebookJson = useCallback(() => {
    const notebookSnapshot = getFullNotebook();
    return notebookSnapshot ? JSON.stringify(notebookSnapshot) : '';
  }, [getFullNotebook]);

  // Get sanitized notebook (removes images, plots, large outputs)
  const getSanitizedNotebook = useCallback((): ISanitizedNotebook => {
    const fullNotebook = getFullNotebook();
    if (!fullNotebook) {
      return {
        notebookName: 'Untitled',
        cells: [],
        imagesRemoved: 0,
        plotsRemoved: 0,
        largeOutputsRemoved: 0
      };
    }

    return sanitizeNotebook(fullNotebook);
  }, [getFullNotebook]);

  // Get active cell information
  const getActiveCellInfo = useCallback((): IActiveCellInfo | null => {
    const sanitized = getSanitizedNotebook();
    const activeCellIndex = getSelectedCellIndex();

    if (activeCellIndex < 0 || activeCellIndex >= sanitized.cells.length) {
      return null;
    }

    const cell = sanitized.cells[activeCellIndex];
    return {
      index: activeCellIndex,
      type: cell.cell_type,
      source: cell.source,
      execution_count: cell.execution_count,
      outputs: cell.outputs
    };
  }, [getSanitizedNotebook, getSelectedCellIndex]);

  const getNearestMarkdownCell = useCallback(() => {
    const panel = notebookTracker.currentWidget;
    if (!panel) {
      return null;
    }

    const notebook = panel.content;
    const model = notebook.model;
    const activeIndex = getSelectedCellIndex();

    if (!model || activeIndex < 0) {
      return null;
    }

    const cells = model.cells;

    for (let i = activeIndex; i >= 0; i--) {
      const cellModel = cells.get(i);
      if (!cellModel) {
        continue;
      }

      if (cellModel.type !== 'markdown') {
        continue;
      }

      const sharedModel = (cellModel as any).sharedModel;
      const source: string | string[] = sharedModel?.source || '';

      const markdownText = Array.isArray(source)
        ? source.join('').trim()
        : (source || '').trim();

      if (markdownText.length > 0) {
        return {
          cellIndex: i,
          text: markdownText
        };
      }
    }

    return null;
  }, [notebookTracker, getSelectedCellIndex]);

  // Get structured context for a request
  const getStructuredContext = useCallback((): IStructuredContext | null => {
    const sanitized = getSanitizedNotebook();
    const activeCellIndex = getSelectedCellIndex();
    const nearestMarkdown = getNearestMarkdownCell();

    return buildStructuredContext(sanitized, activeCellIndex, nearestMarkdown);
  }, [getSanitizedNotebook, getSelectedCellIndex, getNearestMarkdownCell]);

  const refreshSuggestedQuestion = useCallback(() => {
    const panel = notebookTracker.currentWidget;
    const model = panel?.content?.model;
    if (!model) {
      setSuggestedQuestion(null);
      return;
    }
    const cells = Array.from({ length: model.cells.length }, (_, i) =>
      model.cells.get(i)
    ) as unknown as ICellLike[];
    const meta = (model as any).getMetadata?.('chatsight')
      ? { chatsight: (model as any).getMetadata('chatsight') }
      : null;
    const activeCell = panel.content.activeCell?.model as unknown as
      | ICellLike
      | undefined;
    const resolved = summaryCollector.resolveQuestion(activeCell, cells, meta);
    setSuggestedQuestion(resolved.questionId);
  }, [notebookTracker, summaryCollector]);

  useEffect(() => {
    setContextValue(getTrackerState());
    refreshSuggestedQuestion();

    const handleCurrentChanged = () => {
      setContextValue(getTrackerState());
      refreshSuggestedQuestion();
    };

    const handleActiveCellChanged = () => {
      const index = getSelectedCellIndex();
      setContextValue(prev => ({ ...prev, activeCellIndex: index }));
      refreshSuggestedQuestion();
    };

    notebookTracker.currentChanged.connect(handleCurrentChanged);
    notebookTracker.activeCellChanged.connect(handleActiveCellChanged);

    return () => {
      notebookTracker.currentChanged.disconnect(handleCurrentChanged);
      notebookTracker.activeCellChanged.disconnect(handleActiveCellChanged);
    };
  }, [
    getTrackerState,
    getSelectedCellIndex,
    notebookTracker,
    refreshSuggestedQuestion
  ]);

  useEffect(() => {
    let cleanup: (() => void) | null = null;
    let kernelCleanup: (() => void) | null = null;
    const watchedCells = new WeakSet<object>();

    const getCells = (model: any): ICellLike[] =>
      Array.from({ length: model.cells.length }, (_, i) =>
        model.cells.get(i)
      ) as unknown as ICellLike[];

    const getMeta = (model: any): Record<string, unknown> | null => {
      const chatsight = model.getMetadata?.('chatsight');
      return chatsight ? { chatsight } : null;
    };

    const setupSummaryTracking = () => {
      if (cleanup) {
        cleanup();
        cleanup = null;
      }
      if (kernelCleanup) {
        kernelCleanup();
        kernelCleanup = null;
      }

      const panel = notebookTracker.currentWidget;
      const model = panel?.content?.model;
      if (!panel || !model) {
        setAvailableQuestions([]);
        setSuggestedQuestion(null);
        return;
      }

      const syncManifest = () => {
        summaryCollector.resetNotebook(
          panel.context?.path || panel.title?.label || 'unknown',
          getCells(model),
          getMeta(model)
        );
        setAvailableQuestions(summaryCollector.getAvailableQuestions());
        refreshSuggestedQuestion();
      };

      const attachCellEditListeners = () => {
        const list = getCells(model);
        list.forEach(cell => {
          if (cell.type !== 'code' || watchedCells.has(cell as object)) {
            return;
          }
          watchedCells.add(cell as object);
          const shared = (cell as any).sharedModel;
          if (shared?.changed) {
            shared.changed.connect((_: unknown, change: any) => {
              if (!change?.sourceChange?.length) {
                return;
              }
              summaryCollector.recordEdit(
                cell,
                getCells(model),
                getMeta(model)
              );
            });
          }
        });
      };

      syncManifest();
      attachCellEditListeners();

      let disposed = false;
      panel.context?.ready
        ?.then(() => {
          if (!disposed) {
            syncManifest();
            attachCellEditListeners();
          }
        })
        .catch(() => {
          // Ignore readiness errors for closing panels.
        });

      const handleCellsChanged = () => {
        attachCellEditListeners();
      };
      model.cells.changed?.connect(handleCellsChanged);

      const attachKernel = () => {
        if (kernelCleanup) {
          kernelCleanup();
          kernelCleanup = null;
        }
        const kernel = panel.sessionContext?.session?.kernel;
        if (!kernel?.anyMessage) {
          return;
        }
        const onMessage = (
          _: unknown,
          args: { msg: any; direction: string }
        ) => {
          const { msg, direction } = args;
          const msgType = msg?.header?.msg_type;
          if (direction === 'send' && msgType === 'execute_request') {
            const cellId = msg.metadata?.cellId;
            if (!cellId) {
              return;
            }
            const allCells = getCells(model);
            const target = allCells.find(c => c.id === cellId);
            summaryCollector.recordExecuteRequest(
              msg.header.msg_id,
              target,
              allCells,
              getMeta(model)
            );
            return;
          }
          if (direction !== 'recv') {
            return;
          }
          const parentId = msg.parent_header?.msg_id;
          if (!parentId) {
            return;
          }
          if (msgType === 'execute_result') {
            const plain = String(msg.content?.data?.['text/plain'] || '');
            summaryCollector.recordExecuteResult(parentId, plain);
          } else if (msgType === 'execute_reply') {
            summaryCollector.recordExecuteReply(
              parentId,
              String(msg.content?.status || '')
            );
          }
        };
        kernel.anyMessage.connect(onMessage);
        kernelCleanup = () => {
          kernel.anyMessage.disconnect(onMessage);
        };
      };

      attachKernel();
      const onKernelChanged = () => attachKernel();
      panel.sessionContext?.kernelChanged?.connect(onKernelChanged);

      cleanup = () => {
        disposed = true;
        model.cells.changed?.disconnect(handleCellsChanged);
        panel.sessionContext?.kernelChanged?.disconnect(onKernelChanged);
        if (kernelCleanup) {
          kernelCleanup();
          kernelCleanup = null;
        }
        void summaryCollector.flush();
      };
    };

    setupSummaryTracking();
    notebookTracker.currentChanged.connect(setupSummaryTracking);

    const flushTimer = window.setInterval(() => {
      void summaryCollector.flush();
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void summaryCollector.flush();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(flushTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      notebookTracker.currentChanged.disconnect(setupSummaryTracking);
      if (cleanup) {
        cleanup();
      }
    };
  }, [notebookTracker, refreshSuggestedQuestion, summaryCollector]);

  useEffect(() => {
    let cleanup: (() => void) | null = null;

    const setupAutograderLogging = () => {
      if (cleanup) {
        cleanup();
        cleanup = null;
      }

      const panel = notebookTracker.currentWidget;
      if (!panel) {
        return;
      }

      const notebook = panel.content;
      const model = notebook.model;
      if (!model) {
        return;
      }

      const lastLoggedExecutionCount = new Map<number, number | null>();

      const handleAutograderExecution = async (
        cellModel: any,
        cellIndex: number
      ) => {
        if (!cellModel || cellModel.type !== 'code') {
          return;
        }

        const detection = isAutograderExecution(cellModel);
        if (!detection.isGrader) {
          return;
        }

        const executionCount = cellModel.executionCount;
        if (!executionCount || executionCount === null) {
          return;
        }

        const lastLogged = lastLoggedExecutionCount.get(cellIndex);
        if (lastLogged === executionCount) {
          return;
        }

        let outputs: any[] = [];
        if (cellModel.outputs) {
          const cellOutputs = cellModel.outputs;
          if (cellOutputs.length !== undefined) {
            for (let j = 0; j < cellOutputs.length; j++) {
              outputs.push(
                cellOutputs.get ? cellOutputs.get(j) : cellOutputs[j]
              );
            }
          } else if (Array.isArray(cellOutputs)) {
            outputs = cellOutputs;
          }
        }

        if (outputs.length === 0) {
          return;
        }

        let fullOutput = '';
        let hasError = false;

        for (let i = 0; i < outputs.length; i++) {
          const output = outputs[i];
          const parsed = parseGraderOutput(output);

          if (parsed.output) {
            fullOutput += parsed.output;
            if (i < outputs.length - 1) {
              fullOutput += '\n';
            }
          }

          if (!parsed.success) {
            hasError = true;
          }
        }

        const overallSuccess = !hasError && fullOutput.length > 0;
        const graderId = detection.graderId || 'unknown';

        lastLoggedExecutionCount.set(cellIndex, executionCount);

        console.log(
          `[Autograder Logger] ✅ Logging autograder info for cell ${cellIndex}:`,
          {
            grader_id: graderId,
            success: overallSuccess
          }
        );

        await logAutograderEvent({
          grader_id: graderId,
          output: fullOutput.trim(),
          success: overallSuccess,
          notebook: panel.title?.label || ''
        });
      };

      const cells = model.cells;

      const setupCellExecutionListeners = () => {
        const cellConnections: Array<{ disconnect: () => void }> = [];

        for (let i = 0; i < cells.length; i++) {
          const cell = cells.get(i);
          if (cell && cell.type === 'code') {
            if ((cell as any).stateChanged) {
              const handler = () => {
                setTimeout(() => {
                  handleAutograderExecution(cell, i);
                }, 200);
              };
              (cell as any).stateChanged.connect(handler);
              cellConnections.push({
                disconnect: () => (cell as any).stateChanged.disconnect(handler)
              });
            }

            if ((cell as any).outputsChanged) {
              const outputHandler = () => {
                setTimeout(() => {
                  handleAutograderExecution(cell, i);
                }, 100);
              };
              (cell as any).outputsChanged.connect(outputHandler);
              cellConnections.push({
                disconnect: () =>
                  (cell as any).outputsChanged.disconnect(outputHandler)
              });
            }
          }
        }

        return cellConnections;
      };

      const connections: Array<{ disconnect: () => void }> = [];
      let cellConnections: Array<{ disconnect: () => void }> = [];

      const handleCellsChanged = (
        sender: any,
        args: {
          type: string;
          newValues?: any[];
          oldValues?: any[];
          newIndex?: number;
        }
      ) => {
        // Re-setup cell execution listeners when cells are added/changed
        cellConnections.forEach(conn => conn.disconnect());
        cellConnections = setupCellExecutionListeners();
      };

      if (model.cells.changed) {
        model.cells.changed.connect(handleCellsChanged);
        connections.push({
          disconnect: () => model.cells.changed.disconnect(handleCellsChanged)
        });
      }

      cellConnections = setupCellExecutionListeners();

      cleanup = () => {
        connections.forEach(conn => conn.disconnect());
        cellConnections.forEach(conn => conn.disconnect());
      };
    };

    setupAutograderLogging();

    const handleNotebookChanged = () => {
      setupAutograderLogging();
    };

    notebookTracker.currentChanged.connect(handleNotebookChanged);

    return () => {
      notebookTracker.currentChanged.disconnect(handleNotebookChanged);
      if (cleanup) {
        cleanup();
      }
    };
  }, [notebookTracker]);

  const recordTutorQuery = useCallback(
    (confirmedQuestionId: string | null) => {
      summaryCollector.recordTutorQuery(confirmedQuestionId);
      void summaryCollector.flush();
    },
    [summaryCollector]
  );

  const flushSummaries = useCallback(async () => {
    await summaryCollector.flush();
  }, [summaryCollector]);

  const fullContextValue: INotebookContext = {
    ...contextValue,
    availableQuestions,
    suggestedQuestion,
    getNotebookJson,
    getSanitizedNotebook,
    getStructuredContext,
    getActiveCellInfo,
    getNearestMarkdownCell,
    recordTutorQuery,
    flushSummaries,
    commands
  };

  const insertCodeBelowActiveCell = useCallback(
    (code: string) => {
      const panel = notebookTracker.currentWidget;
      if (!panel) {
        return;
      }

      const nb = panel.content;

      try {
        NotebookActions.insertBelow(nb);

        try {
          NotebookActions.changeCellType(nb, 'code');
        } catch (e) {
          console.debug(
            'changeCellType not available or failed, cell may not be converted to code type',
            e
          );
        }

        const newCell = nb.activeCell;
        if (newCell && newCell.model) {
          const modelAny = newCell.model;
          const shared = modelAny.sharedModel ?? null;

          if (shared) {
            shared.setSource(code);
            console.debug('insertCode: wrote via sharedModel.setSource');
          } else {
            console.warn('insertCode: sharedModel not found', newCell.model);
          }
        }
      } catch (e) {
        console.error('Failed to insert code cell', e);
      }
    },
    [notebookTracker]
  );

  fullContextValue.insertCodeBelowActiveCell = insertCodeBelowActiveCell;

  return (
    <NotebookContext.Provider value={fullContextValue}>
      {children}
    </NotebookContext.Provider>
  );
}

export function useNotebook() {
  const context = useContext(NotebookContext);
  if (!context) {
    throw new Error('useNotebook must be used within an NotebookProvider');
  }
  return context;
}
