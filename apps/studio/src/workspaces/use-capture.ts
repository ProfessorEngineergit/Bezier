/**
 * Visualize's Capture: saves the picture and answers where it went, for a moment where errors are
 * shown (Nib speaks in Modeling only). A silent download looked like nothing happened (audit D3).
 */

import type { PresentationRenderer } from '@bezier/renderer';
import { type RefObject, useEffect, useState } from 'react';
import { setReportPicture } from '../report/ReportHost.js';
import { save } from './download.js';

export function useCapture(
  engine: RefObject<PresentationRenderer | null>,
  setError: (message: string) => void,
) {
  const [saved, setSaved] = useState('');
  useEffect(() => {
    if (saved === '') return;
    const timer = window.setTimeout(() => setSaved(''), 4000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const capture = () => {
    void engine.current?.capture().then(async (blob) => {
      if (!blob) {
        setError('The capture came back empty. Try again once the render has settled.');
        return;
      }
      try {
        const where = await save(blob, 'bezier-render.png', 'image/png');
        if (where !== null) setSaved(`The picture is saved as ${where}.`);
      } catch {
        setError('The picture could not be saved. Try another folder.');
      }
    });
  };
  return { capture, saved };
}

/** While Visualize is shown, a problem report pictures its render, not the hidden Modeling view. */
export function useReportPicture(engine: RefObject<PresentationRenderer | null>, active: boolean) {
  useEffect(() => {
    if (!active) return;
    return setReportPicture(async () => (await engine.current?.capture()) ?? null);
  }, [engine, active]);
}
