import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

const QUEUE_STATE_PATH = path.resolve('.data/transaction/queue-state.json');

export interface QueueJob {
  id: string;
  tpsId: number;
  voterLeaf: string;
  status: 'queued' | 'processing' | 'success' | 'failed';
  queuedAt: string;
  startedAt?: string;
  completedAt?: string;
  txHash?: string;
  errorMessage?: string;
}

class VoteQueueManager {
  private queue: QueueJob[] = [];
  private processing = false;

  private persistState() {
    try {
      fs.mkdirSync(path.dirname(QUEUE_STATE_PATH), { recursive: true });
      const recent = this.queue.slice(-50);
      fs.writeFileSync(QUEUE_STATE_PATH, JSON.stringify(recent, null, 2));
    } catch (err) {
      console.error('[VoteQueueManager] Gagal menyimpan status antrean:', err);
    }
  }

  enqueue(tpsId: number, voterLeaf: string, task: () => Promise<string>): Promise<string> {
    const job: QueueJob = {
      id: randomUUID(),
      tpsId,
      voterLeaf,
      status: 'queued',
      queuedAt: new Date().toISOString(),
    };
    this.queue.push(job);
    this.persistState();

    return new Promise((resolve, reject) => {
      (job as any)._task = task;
      (job as any)._resolve = resolve;
      (job as any)._reject = reject;
      this.processNext();
    });
  }

  private async processNext() {
    if (this.processing) return;
    const job = this.queue.find((j) => j.status === 'queued');
    if (!job) return;

    this.processing = true;
    job.status = 'processing';
    job.startedAt = new Date().toISOString();
    this.persistState();

    try {
      const txHash = await (job as any)._task();
      job.status = 'success';
      job.txHash = txHash;
      job.completedAt = new Date().toISOString();
      (job as any)._resolve(txHash);
    } catch (err: any) {
      job.status = 'failed';
      job.errorMessage = err.message || String(err);
      job.completedAt = new Date().toISOString();
      (job as any)._reject(err);
    } finally {
      this.persistState();
      this.processing = false;
      this.processNext();
    }
  }

  getQueueDepth(): number {
    return this.queue.filter((j) => j.status === 'queued' || j.status === 'processing').length;
  }

  getQueueState(): QueueJob[] {
    return this.queue;
  }

  getStats() {
    let total = 0;
    let success = 0;
    let failed = 0;
    const LOG_PATH = path.resolve('.data/transaction/vote-audit.log.jsonl');
    if (fs.existsSync(LOG_PATH)) {
      try {
        const lines = fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean);
        total = lines.length;
        for (const line of lines) {
          try {
            const entry = JSON.parse(line);
            if (entry.status === 'success') success++;
            else failed++;
          } catch {}
        }
      } catch (err) {
        console.error('[VoteQueueManager] Gagal membaca stats dari log:', err);
      }
    }
    return { total, success, failed };
  }
}

export const voteQueue = new VoteQueueManager();
