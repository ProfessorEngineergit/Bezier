/**
 * The floating parts in the gallery: a menu with groups, a submenu, a tick, a reason for a grey item
 * and a red delete; a right-click menu read from the actions registry; a dropdown; a dialog with a
 * dropdown inside (for the Escape order); the command search; tooltips; a menu at the window's edge.
 * `#gallery-said` shows what the last choice ran, for the tests.
 */

import { FolderIcon, MoreIcon, SolidBoxIcon } from '@bezier/ui';
import {
  Button,
  CommandSearch,
  Dialog,
  Dropdown,
  IconButton,
  List,
  Menu,
  type MenuGroup,
  menuFor,
  Panel,
  Row,
  registerActions,
  useMenu,
} from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function groups(say: (what: string) => void): MenuGroup[] {
  return [
    {
      items: [
        { id: 'rename', label: 'Rename', shortcut: 'F2', run: () => say('rename') },
        { id: 'duplicate', label: 'Duplicate', shortcut: '⌘D', run: () => say('duplicate') },
      ],
    },
    {
      items: [
        {
          id: 'move',
          label: 'Move to folder',
          items: [
            {
              items: [
                {
                  id: 'housing',
                  label: 'Housing',
                  icon: <FolderIcon />,
                  run: () => say('housing'),
                },
                {
                  id: 'fasteners',
                  label: 'Fasteners',
                  icon: <FolderIcon />,
                  run: () => say('fasteners'),
                },
              ],
            },
          ],
        },
        { id: 'isolate', label: 'Isolate', checked: false, run: () => say('isolate') },
        { id: 'grid', label: 'Show grid', checked: true, run: () => say('grid') },
        { id: 'hide', label: 'Hide', disabled: 'It is the only body shown.' },
      ],
    },
    { items: [{ id: 'delete', label: 'Delete', danger: true, run: () => say('delete') }] },
  ];
}

export function GalleryOverlays() {
  const [said, setSaid] = useState('');
  const [menuAt, setMenuAt] = useState<DOMRect | null>(null);
  const [edgeAt, setEdgeAt] = useState<DOMRect | null>(null);
  const [dialog, setDialog] = useState(false);
  const [search, setSearch] = useState(false);
  const [units, setUnits] = useState<'mm' | 'cm' | 'in'>('mm');
  const [inDialog, setInDialog] = useState<'a3' | 'a4'>('a3');
  const more = useRef<HTMLButtonElement>(null);
  const dialogOpener = useRef<HTMLButtonElement>(null);
  const edge = useRef<HTMLButtonElement>(null);
  const rowMenu = useMenu('Lid');

  useEffect(
    () =>
      registerActions<{ name: string }>('body', (body) => [
        {
          id: 'duplicate',
          label: 'Duplicate',
          group: 'edit',
          shortcut: '⌘D',
          run: () => setSaid(`duplicate ${body.name}`),
        },
        {
          id: 'export',
          label: 'Export…',
          group: 'file',
          run: () => setSaid(`export ${body.name}`),
        },
        {
          id: 'delete',
          label: 'Delete',
          group: 'delete',
          run: () => setSaid(`delete ${body.name}`),
        },
      ]),
    [],
  );
  useEffect(
    () =>
      registerActions('app', () => [
        {
          id: 'export-stl',
          label: 'Export as STL',
          group: 'file',
          keywords: 'mesh print',
          run: () => setSaid('export-stl'),
        },
        {
          id: 'new-sketch',
          label: 'New sketch',
          group: 'edit',
          shortcut: 'S',
          run: () => setSaid('new-sketch'),
        },
        { id: 'section', label: 'Section view', group: 'view', run: () => setSaid('section') },
      ]),
    [],
  );
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <Panel
      actions={
        <IconButton
          label="More"
          onClick={() => setMenuAt(more.current?.getBoundingClientRect() ?? null)}
          ref={more}
        >
          <MoreIcon />
        </IconButton>
      }
      className="gallery__panel gallery__panel--short"
      label="Overlays"
      title="Overlays"
    >
      <List label="Bodies">
        <Row
          icon={<SolidBoxIcon />}
          name="Lid"
          onContextMenu={(event) => {
            event.preventDefault();
            rowMenu.open(event, menuFor('body', { name: 'Lid' }));
          }}
        />
      </List>
      <Dropdown
        label="Units"
        onChange={setUnits}
        options={[
          { value: 'mm', label: 'Millimetres' },
          { value: 'cm', label: 'Centimetres' },
          { value: 'in', label: 'Inches' },
        ]}
        value={units}
      />
      <div className="gallery__gap" />
      <div className="bz-buttons">
        <Button onClick={() => setDialog(true)} ref={dialogOpener}>
          Open dialog
        </Button>
        <Button onClick={() => setSearch(true)}>Search ⌘K</Button>
      </div>
      <p className="bz-panel__foot" id="gallery-said">
        {said === '' ? 'Nothing chosen yet' : `Ran ${said}`}
      </p>
      {/* Drawn into the body: inside the glass panel, `position: fixed` would be the panel's. */}
      {createPortal(
        <button
          className="bz-button gallery__edge"
          onClick={() => setEdgeAt(edge.current?.getBoundingClientRect() ?? null)}
          ref={edge}
          type="button"
        >
          Edge menu
        </button>,
        document.body,
      )}
      {menuAt !== null && (
        <Menu
          anchor={menuAt}
          groups={groups(setSaid)}
          label="More"
          onClose={() => setMenuAt(null)}
          trigger={more.current}
        />
      )}
      {edgeAt !== null && (
        <Menu
          anchor={edgeAt}
          groups={groups(setSaid)}
          label="Edge"
          onClose={() => setEdgeAt(null)}
          trigger={edge.current}
        />
      )}
      {rowMenu.element}
      {dialog && (
        <Dialog
          actions={
            <>
              <Button onClick={() => setDialog(false)}>Cancel</Button>
              <Button onClick={() => setDialog(false)} variant="primary">
                Save
              </Button>
            </>
          }
          label="Sheet"
          onClose={() => setDialog(false)}
          title="Sheet"
          trigger={dialogOpener.current}
        >
          <Dropdown
            label="Size"
            onChange={setInDialog}
            options={[
              { value: 'a3', label: 'A3' },
              { value: 'a4', label: 'A4' },
            ]}
            value={inDialog}
          />
        </Dialog>
      )}
      {search && (
        <CommandSearch
          context={[{ kind: 'body', name: 'Lid', target: { name: 'Lid' } }]}
          onClose={() => setSearch(false)}
        />
      )}
    </Panel>
  );
}
