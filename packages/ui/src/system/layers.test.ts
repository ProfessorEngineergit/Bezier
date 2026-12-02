import { afterEach, describe, expect, it } from 'vitest';
import {
  escapeTarget,
  hasLayerAbove,
  openLayers,
  pushLayer,
  resetLayers,
  setScreen,
  setToolActive,
} from './layers.js';

afterEach(resetLayers);

describe('layers', () => {
  it('are ordered menu, dialog, tool, panel, newest first within a kind', () => {
    pushLayer('panel', () => true);
    pushLayer('tool', () => true);
    pushLayer('menu', () => true);
    pushLayer('dialog', () => true);
    pushLayer('menu', () => true);
    expect(openLayers()).toEqual(['menu', 'menu', 'dialog', 'tool', 'panel']);
  });

  it('come off when removed', () => {
    const off = pushLayer('dialog', () => true);
    expect(hasLayerAbove('tool')).toBe(true);
    off();
    expect(hasLayerAbove('tool')).toBe(false);
  });

  it('a dialog tied to a screen closes when the screen changes', () => {
    setScreen('project');
    const closed: string[] = [];
    pushLayer(
      'dialog',
      () => {
        closed.push('report');
        return true;
      },
      'project',
    );
    pushLayer('panel', () => {
      closed.push('free');
      return true;
    });
    setScreen('library');
    expect(closed).toEqual(['report']);
  });

  it('a panel waits while the page still has a tool that takes Escape; a menu does not', () => {
    let drawing = true;
    setToolActive(() => drawing);
    pushLayer('panel', () => true);
    expect(escapeTarget()).toBeNull();
    drawing = false;
    expect(escapeTarget()).toBe('panel');
    drawing = true;
    pushLayer('menu', () => true);
    expect(escapeTarget()).toBe('menu');
  });
});
