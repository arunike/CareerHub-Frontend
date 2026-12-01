import { useEffect, useRef, useState } from 'react';

// Sub-pixel scroll positions never quite reach the end, so a pixel of slack counts as there.
const EDGE_SLACK_PX = 1;

// Which ends of a sideways-scrolling row have content past them, so the row can fade only those.
export const useHorizontalOverflow = <T extends HTMLElement>(contentKey: unknown) => {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const measure = () => {
      const start = row.scrollLeft > EDGE_SLACK_PX;
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - EDGE_SLACK_PX;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    measure();
    row.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    Array.from(row.children).forEach((child) => observer.observe(child));
    return () => {
      row.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [contentKey]);

  return { ref, fadeStart: edges.start, fadeEnd: edges.end };
};
