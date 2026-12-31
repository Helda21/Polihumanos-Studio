export type BatchItemState = 'pending' | 'processing' | 'completed' | 'error' | 'cancelled';

export interface BatchItem<T> {
  id: string;
  label: string;
  payload: T;
  state: BatchItemState;
  progress: number;
  attempt: number;
  error?: string;
}

export interface BatchRunOptions {
  retries?: number;
  signal?: AbortSignal;
}

export async function runSequentialBatch<T, R>(
  initial: Array<Pick<BatchItem<T>, 'id' | 'label' | 'payload'>>,
  worker: (item: BatchItem<T>, report: (progress: number) => void) => Promise<R>,
  onUpdate?: (items: BatchItem<T>[]) => void,
  options: BatchRunOptions = {},
): Promise<{ items: BatchItem<T>[]; results: Array<{ id: string; value: R }> }> {
  const retries = Math.max(0, options.retries ?? 1);
  const items: BatchItem<T>[] = initial.map((item) => ({ ...item, state: 'pending', progress: 0, attempt: 0 }));
  const results: Array<{ id: string; value: R }> = [];
  const publish = () => onUpdate?.(items.map((item) => ({ ...item })));
  publish();
  for (const item of items) {
    if (options.signal?.aborted) {
      item.state = 'cancelled';
      publish();
      continue;
    }
    item.state = 'processing';
    item.progress = 0;
    publish();
    let completed = false;
    while (!completed && item.attempt <= retries) {
      item.attempt += 1;
      try {
        const value = await worker(item, (progress) => { item.progress = Math.max(0, Math.min(100, progress)); publish(); });
        item.state = 'completed';
        item.progress = 100;
        results.push({ id: item.id, value });
        completed = true;
      } catch (error) {
        item.error = error instanceof Error ? error.message : String(error);
        if (options.signal?.aborted) {
          item.state = 'cancelled';
          completed = true;
        } else if (item.attempt > retries) {
          item.state = 'error';
          completed = true;
        }
      }
      publish();
    }
  }
  return { items, results };
}
