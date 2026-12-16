/**
 * Quantum Distribution Web Worker (quantum.ts)
 * Thin, resilient Web Worker shell delegating to canonical quantumSolverEngine.ts.
 */

import {
  WorkerInboundMessage,
  WorkerInboundType,
  WorkerOutboundType,
  StartDistributionMessage,
} from '../types/workerMessages';
import { solveQuantumTimetable } from '../utils/quantumSolverEngine';

let shouldStop = false;
let currentWorkerIndex = 0;
let isCurrentlySolving = false;
const workerStartTime = performance.now();

self.addEventListener('error', (event: ErrorEvent) => {
  try {
    self.postMessage({
      type: WorkerOutboundType.UNCAUGHT_EXCEPTION,
      message: event.message || 'Worker Uncaught Exception',
      stack: event.error?.stack || `${event.filename}:${event.lineno}:${event.colno}`,
      workerIndex: currentWorkerIndex,
      isFatal: true,
      canRetry: true,
    });
  } catch (postErr) {
    console.error('[Worker Global Error]', event, postErr);
  }
});

self.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
  try {
    const reason = event.reason;
    self.postMessage({
      type: WorkerOutboundType.UNCAUGHT_EXCEPTION,
      message: reason && reason.message ? reason.message : String(reason),
      stack: reason && reason.stack ? reason.stack : undefined,
      workerIndex: currentWorkerIndex,
      isFatal: false,
      canRetry: true,
    });
  } catch (postErr) {
    console.error('[Worker Global Unhandled Rejection]', event, postErr);
  }
});

self.addEventListener('messageerror', (event: MessageEvent) => {
  try {
    self.postMessage({
      type: WorkerOutboundType.ERROR,
      message: 'Worker received non-deserializable message payload (MessageError)',
      workerIndex: currentWorkerIndex,
      isFatal: true,
      canRetry: true,
    });
  } catch (e) {
    console.error('[Worker MessageError]', event, e);
  }
});

class WorkerProgressReporter {
  private lastEmitTime = 0;
  private lastProgress = -1;
  private throttleMs = 80;

  constructor(throttleMs = 80) {
    this.throttleMs = throttleMs;
  }

  public setThrottle(ms: number) {
    this.throttleMs = ms;
  }

  public report(
    progress: number,
    phase: string,
    iter?: number,
    unplaced?: number,
    stats?: { temperature?: number; bestCost?: number },
    force = false
  ) {
    const now = performance.now();
    const progressChanged = Math.abs(progress - this.lastProgress) >= 1;
    if (force || progressChanged || now - this.lastEmitTime >= this.throttleMs) {
      this.lastEmitTime = now;
      this.lastProgress = progress;
      self.postMessage({
        type: WorkerOutboundType.PROGRESS,
        progress,
        phase,
        workerIndex: currentWorkerIndex,
        iter,
        unplaced,
        stats,
      });
    }
  }
}

const progressReporter = new WorkerProgressReporter(80);

async function runQuantumDistribution(payload: StartDistributionMessage['payload']) {
  if (isCurrentlySolving) {
    shouldStop = true;
    await new Promise((r) => setTimeout(r, 20));
  }

  isCurrentlySolving = true;
  shouldStop = false;
  currentWorkerIndex = payload.workerIndex || 0;

  if (payload.options?.progressThrottleMs) {
    progressReporter.setThrottle(payload.options.progressThrottleMs);
  }

  // Yield briefly so initial start message settles
  await new Promise((r) => setTimeout(r, 10));
  if (shouldStop) {
    isCurrentlySolving = false;
    return;
  }

  try {
    const resultPayload = await solveQuantumTimetable(payload, {
      shouldStop: () => shouldStop,
      onProgress: (progress, phase, iter, unplaced, stats, force) => {
        progressReporter.report(progress, phase, iter, unplaced, stats, force);
      },
      yieldToEventLoop: () => new Promise((res) => setTimeout(res, 0)),
    });

    self.postMessage({
      type: WorkerOutboundType.DONE,
      payload: resultPayload,
    });
  } catch (err: any) {
    self.postMessage({
      type: WorkerOutboundType.ERROR,
      message: err?.message || 'Dağıtım çözümü üretilemedi.',
      stack: err?.stack,
      workerIndex: currentWorkerIndex,
      isFatal: false,
      canRetry: false,
    });
  } finally {
    isCurrentlySolving = false;
  }
}

self.onmessage = function (e: MessageEvent<WorkerInboundMessage | any>) {
  try {
    const data = e.data;
    if (!data) return;

    if (data.type === WorkerInboundType.STOP || data.type === 'stop') {
      shouldStop = true;
      return;
    }

    if (data.type === WorkerInboundType.PING || data.type === 'ping') {
      self.postMessage({
        type: WorkerOutboundType.PONG,
        workerIndex: currentWorkerIndex,
        timestamp: data.timestamp || Date.now(),
        uptimeMs: performance.now() - workerStartTime,
      });
      return;
    }

    if (data.type === WorkerInboundType.CLEANUP || data.type === 'cleanup') {
      shouldStop = true;
      isCurrentlySolving = false;
      return;
    }

    shouldStop = false;
    const payload = data.payload || data;

    runQuantumDistribution(payload).catch((err) => {
      isCurrentlySolving = false;
      self.postMessage({
        type: WorkerOutboundType.ERROR,
        message: 'Worker İşlem Hatası: ' + (err?.message || String(err)),
        stack: err?.stack,
        workerIndex: currentWorkerIndex,
        isFatal: true,
        canRetry: true,
      });
    });
  } catch (syncErr: any) {
    isCurrentlySolving = false;
    self.postMessage({
      type: WorkerOutboundType.UNCAUGHT_EXCEPTION,
      message: 'Worker Senkron Hatası: ' + (syncErr?.message || String(syncErr)),
      stack: syncErr?.stack,
      workerIndex: currentWorkerIndex,
      isFatal: true,
      canRetry: true,
    });
  }
};
