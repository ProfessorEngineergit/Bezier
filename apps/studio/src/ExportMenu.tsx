/**
 * Export, on the design system's menu. Its first line names what goes out ("All 3 bodies",
 * "Body 1") and opens a submenu to change it: all, the selected ones, or bodies ticked one after
 * another, found by name in a long project. So a body can be exported without selecting it first; a body's own menu opens Export with that body already chosen. Each format says in one
 * sentence what it keeps or loses (STL drops every curve), so the format is always an explicit
 * choice. The mesh detail is chosen on the way and leaves the menu open.
 */

import { Menu, type MenuGroup, type MenuItem } from '@bezier/ui/system';
import { useState } from 'react';
import { MESH_QUALITIES, type MeshQuality, meshQuality, setMeshQuality } from './mesh-quality.js';
import type { ExportFormat } from './use-export.js';
import { EXPORT_FORMATS } from './use-export.js';

export interface ExportBody {
  key: string;
  label: string;
  hidden: boolean;
}

export interface ExportMenuProps {
  /** Writes the format; `keys` are the bodies that go out, null for all of them. */
  onPick: (format: ExportFormat, keys: readonly string[] | null) => void;
  onClose: () => void;
  /** The Export button, to open under and to give focus back to. */
  anchor: HTMLElement;
  bodies: readonly ExportBody[];
  /** The bodies picked in the model: Export starts with those. */
  selectedKeys: readonly string[];
  /** Opened from a body's menu: Export starts with these. */
  startKeys?: readonly string[] | null;
  /** Whether a sketch is open or selected, which DXF and SVG write. */
  hasSketch?: boolean;
}

const same = (a: readonly string[] | null, b: readonly string[] | null) =>
  a === b || (a !== null && b !== null && a.length === b.length && a.every((k) => b.includes(k)));

/** What goes out, in words. */
export function scopeLabel(keys: readonly string[] | null, bodies: readonly ExportBody[]): string {
  if (keys === null) {
    const shown = bodies.filter((b) => !b.hidden).length;
    return shown === 1 ? 'The one body' : `All ${String(shown)} bodies`;
  }
  if (keys.length === 1) return bodies.find((b) => b.key === keys[0])?.label ?? 'One body';
  return `${String(keys.length)} bodies`;
}

export function ExportMenu({
  onPick,
  onClose,
  anchor,
  bodies,
  selectedKeys,
  startKeys = null,
  hasSketch = false,
}: ExportMenuProps) {
  const [scope, setScope] = useState<readonly string[] | null>(
    startKeys ?? (selectedKeys.length > 0 ? selectedKeys : null),
  );
  const [quality, setQuality] = useState<MeshQuality>(meshQuality);

  const shown = bodies.filter((body) => !body.hidden);
  // Ticking bodies one after another builds the set; unticking the last goes back to all of them.
  const toggle = (key: string) =>
    setScope((now) => {
      const base = now ?? [];
      const next = base.includes(key) ? base.filter((k) => k !== key) : [...base, key];
      return next.length === 0 || next.length === shown.length ? null : next;
    });

  const scopeChoices: MenuGroup[] = [
    {
      items: [
        {
          id: 'all',
          label: scopeLabel(null, bodies),
          checked: scope === null,
          keepOpen: true,
          run: () => setScope(null),
        },
        ...(selectedKeys.length > 1
          ? [
              {
                id: 'selected',
                label: `The ${String(selectedKeys.length)} selected`,
                checked: same(scope, selectedKeys),
                keepOpen: true,
                run: () => setScope(selectedKeys),
              },
            ]
          : []),
      ],
    },
    {
      label: 'Or these',
      items: shown.map<MenuItem>((body) => ({
        id: `body:${body.key}`,
        label: body.label,
        checked: scope !== null && scope.includes(body.key),
        keepOpen: true,
        run: () => toggle(body.key),
      })),
    },
  ];

  const format = (id: ExportFormat): MenuItem => {
    const info = EXPORT_FORMATS.find((f) => f.id === id);
    const sketchMissing = info?.of === 'sketch' && !hasSketch;
    return {
      id,
      label: info?.label ?? id,
      note: info?.note,
      disabled: sketchMissing ? 'Open or select a sketch to write it as a drawing.' : undefined,
      run: () => onPick(id, info?.of === 'sketch' ? null : scope),
    };
  };
  const partFormats = EXPORT_FORMATS.filter((f) => f.of === 'part').map((f) => format(f.id));
  const sketchFormats = EXPORT_FORMATS.filter((f) => f.of === 'sketch').map((f) => format(f.id));

  const groups: MenuGroup[] = [
    {
      items: [
        {
          id: 'scope',
          label: scopeLabel(scope, bodies),
          note: 'What goes out',
          items: scopeChoices,
          // A long project gets a field to find its bodies by name.
          search: shown.length > 8 ? 'Find a body' : undefined,
        },
      ],
    },
    {
      label: 'Mesh for STL and 3MF',
      radio: true,
      items: (Object.keys(MESH_QUALITIES) as MeshQuality[]).map((key) => ({
        id: `quality:${key}`,
        label: MESH_QUALITIES[key].label,
        shortcut: `${String(MESH_QUALITIES[key].linearDeflection)} mm`,
        checked: quality === key,
        keepOpen: true,
        run: () => {
          setQuality(key);
          setMeshQuality(key);
        },
      })),
    },
    { items: partFormats },
    ...(sketchFormats.length > 0 ? [{ label: 'A sketch as a drawing', items: sketchFormats }] : []),
  ];

  return (
    <Menu
      anchor={anchor.getBoundingClientRect()}
      groups={groups}
      label="Export"
      minWidth={320}
      onClose={onClose}
      trigger={anchor}
    />
  );
}

/** Export on a shared project whose link does not allow it: the same menu, saying why. */
export function ExportRefused({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  return (
    <Menu
      anchor={anchor.getBoundingClientRect()}
      groups={[
        {
          items: [
            {
              id: 'refused',
              label: 'Exporting is off',
              note: 'Whoever shared this project has not allowed exporting it.',
              disabled: 'Whoever shared this project has not allowed exporting it.',
              run: () => {},
            },
          ],
        },
      ]}
      label="Export"
      onClose={onClose}
      trigger={anchor}
    />
  );
}
