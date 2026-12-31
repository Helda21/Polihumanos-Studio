import { describe, expect, it } from 'vitest';
import { runSequentialBatch } from './batch';

describe('sequential production queue', () => {
  it('processes items in order and reports completed progress', async () => {
    const order: string[] = [];
    const result = await runSequentialBatch([{ id: 'a', label: 'A', payload: 1 }, { id: 'b', label: 'B', payload: 2 }], async (item, report) => {
      order.push(item.id);
      report(50);
      return item.payload * 2;
    });
    expect(order).toEqual(['a', 'b']);
    expect(result.results.map((item) => item.value)).toEqual([2, 4]);
    expect(result.items.every((item) => item.state === 'completed')).toBe(true);
  });

  it('retries a failed item before marking it complete', async () => {
    let attempts = 0;
    const result = await runSequentialBatch([{ id: 'a', label: 'A', payload: 1 }], async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('temporary');
      return 'ok';
    }, undefined, { retries: 1 });
    expect(attempts).toBe(2);
    expect(result.items[0].state).toBe('completed');
  });
});
