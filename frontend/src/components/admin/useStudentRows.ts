import { useCallback, useLayoutEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

// Keep normal document scrolling for short lists. Measure wrapped rows on
// smaller displays instead of assuming a fixed contact or name height.
export function useStudentRows<T extends { id: string }>(students: T[]) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = students.length > 80;
  const virtual = useVirtualizer({
    enabled,
    count: students.length,
    getScrollElement: () => ref.current,
    getItemKey: useCallback((i: number) => students[i].id, [students]),
    estimateSize: () => 88,
    overscan: 6,
  });
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [students]);
  const items = virtual.getVirtualItems();
  const last = items[items.length - 1];
  return {
    container: { ref, className: enabled ? 'max-h-[65dvh] overflow-auto' : 'overflow-x-auto' },
    before: items[0]?.start ?? 0,
    after: last ? Math.max(0, virtual.getTotalSize() - last.end) : 0,
    rows: enabled
      ? items.map(({ index }) => ({
          student: students[index],
          props: { 'data-index': index, 'aria-rowindex': index + 2, ref: virtual.measureElement },
        }))
      : students.map(student => ({ student, props: {} })),
  };
}
