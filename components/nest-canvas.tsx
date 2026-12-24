import { useEffect, useRef } from 'react';
import type { NestView } from '@/components/scene/small';
import { tr } from '@/lib/i18n';
export const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Three strips of floor exist from the start; each remembered word adds four. */
export const stripsFor = (known: number) => 84 + known * 3;
export function NestCanvas({
  known,
  words,
}: {
  known: number;
  words: string[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef<NestView | null>(null);
  const latest = useRef({ known, words });
  useEffect(() => {
    latest.current = { known, words };
    view.current?.setCount(stripsFor(known));
  }, [known, words]);
  useEffect(() => {
    let live = true;
    void import('@/components/scene/small')
      .then((m) => {
        if (!live || !ref.current) return;
        view.current = new m.NestView(
          ref.current,
          latest.current.words,
          reducedMotion(),
        );
        view.current.setCount(stripsFor(latest.current.known));
      })
      .catch(() => {
        /* Without WebGL the numbers beside the nest carry the information. */
      });
    return () => {
      live = false;
      view.current?.dispose();
      view.current = null;
    };
  }, []);
  return (
    <>
      <canvas ref={ref} className="nest-canvas" aria-hidden="true" />
      <span className="sr-only">
        {tr(
          'A paper nest that grows with every word you remember. Words so far: ',
          'Chiếc tổ giấy lớn dần theo mỗi từ bạn nhớ. Số từ hiện tại: ',
        ) + known}
      </span>
    </>
  );
}
