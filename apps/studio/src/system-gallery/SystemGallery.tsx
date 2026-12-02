/**
 * Every part of the design system in every state, at `/?system`. The grid test
 * (`e2e/system/grid.spec.ts`) measures this page in each density, interface scale and theme, so a
 * part that drifts off the grid fails there before any screen uses it. `density`, `scale` and
 * `theme` in the address choose the combination.
 */

import {
  ExtrudeIcon,
  EyeIcon,
  EyeOffIcon,
  FolderIcon,
  FolderPlusIcon,
  MoreIcon,
  SearchIcon,
  SketchIcon,
  SolidBoxIcon,
} from '@bezier/ui';
import {
  Button,
  Buttons,
  Fields,
  Group,
  IconButton,
  installTooltips,
  Key,
  List,
  NumberField,
  Panel,
  Row,
  ScrollArea,
  SearchField,
  Segment,
  Setting,
  Switch,
} from '@bezier/ui/system';
import { useEffect, useState } from 'react';
import { endLoadingNow } from '../boot-loader.js';
import { GalleryOverlays } from './GalleryOverlays.js';
import './system-gallery.css';

/** Applies the combination from the address, so a test can load each one directly. */
function useCombination() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const el = document.documentElement;
    el.dataset.density = params.get('density') ?? 'comfortable';
    el.dataset.interfaceScale = params.get('scale') ?? 'default';
    const theme = params.get('theme');
    if (theme === 'light' || theme === 'dark') el.dataset.theme = theme;
    else el.removeAttribute('data-theme');
    // The page has nothing to load: the start screen from index.html goes at once.
    endLoadingNow();
    return installTooltips();
  }, []);
}

const PARTS = Array.from({ length: 24 }, (_, i) => `Bracket part ${String(i + 1)}`);

function ItemsPanel() {
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState(true);
  return (
    <Panel
      actions={
        <>
          <IconButton label="New folder">
            <FolderPlusIcon />
          </IconButton>
          <IconButton label="More">
            <MoreIcon />
          </IconButton>
        </>
      }
      className="gallery__panel"
      label="Items"
      title="Items"
    >
      <SearchField
        icon={<SearchIcon />}
        onChange={setQuery}
        placeholder="Find an item"
        trail={<span className="bz-chevron" data-open="" />}
        value={query}
      />
      <ScrollArea>
        <List kind="tree" label="Items">
          <Group open title="Bodies" trail={<span>27</span>} onToggle={() => {}} />
          <Row
            icon={<FolderIcon />}
            name="Housing"
            role="treeitem"
            trail={<span className="bz-chevron" data-open="" />}
          />
          <Row
            depth={1}
            icon={<SolidBoxIcon />}
            name="Lid"
            role="treeitem"
            selected
            actions={<Eye />}
          />
          <Row
            depth={1}
            icon={<SolidBoxIcon />}
            name="Base"
            role="treeitem"
            data-hover=""
            actions={<Eye />}
          />
          <Row
            depth={1}
            icon={<SolidBoxIcon />}
            name="A body with a very long name that has to end in an ellipsis"
            role="treeitem"
            trail={
              <span className="bz-avatar" style={{ ['--person' as string]: '#c9a27a' }}>
                A
              </span>
            }
          />
          <Row
            dim
            icon={<SolidBoxIcon />}
            name="Hidden spacer"
            role="treeitem"
            trail={
              <IconButton label="Show Hidden spacer">
                <EyeOffIcon />
              </IconButton>
            }
          />
          <Row
            icon={<SolidBoxIcon />}
            name="Renamed"
            onRename={() => setRenaming(false)}
            renaming={renaming}
            role="treeitem"
          />
          {PARTS.map((name) => (
            <Row
              icon={<SolidBoxIcon />}
              key={name}
              name={name}
              role="treeitem"
              trail={<span>2</span>}
            />
          ))}
          <Group open={false} title="Sketches" trail={<span>2</span>} onToggle={() => {}} />
          <Row icon={<SketchIcon />} name="Sketch 1" role="treeitem" />
        </List>
      </ScrollArea>
    </Panel>
  );
}

function Eye() {
  return (
    <IconButton label="Hide">
      <EyeIcon />
    </IconButton>
  );
}

function HistoryPanel() {
  return (
    <Panel className="gallery__panel" label="History" title="History" foot="3 steps · saved">
      <ScrollArea>
        <List label="Steps">
          <Group title="Today" trail={<span>3</span>} />
          <Row icon={<SketchIcon />} name="Sketch 1" trail={<span>09:12</span>} />
          <Row icon={<ExtrudeIcon />} name="Extrude" selected trail={<span>09:13</span>} />
          <Row dim icon={<ExtrudeIcon />} name="Fillet" trail={<span>09:20</span>} />
        </List>
      </ScrollArea>
    </Panel>
  );
}

function InspectorPanel() {
  const [distance, setDistance] = useState(15);
  const [taper, setTaper] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward' | 'both'>('forward');
  const [hidden, setHidden] = useState(true);
  return (
    <Panel
      actions={
        <IconButton label="More">
          <MoreIcon />
        </IconButton>
      }
      className="gallery__panel gallery__panel--short"
      label="Extrude"
      title="Extrude"
    >
      <Fields columns={2}>
        <NumberField label="Distance" onChange={setDistance} unit="mm" value={distance} />
        <NumberField label="Taper" onChange={setTaper} unit="°" value={taper} />
      </Fields>
      <Segment
        label="Direction"
        onChange={setDirection}
        options={[
          { value: 'forward', label: 'Forward' },
          { value: 'backward', label: 'Backward' },
          { value: 'both', label: 'Both' },
        ]}
        value={direction}
      />
      <div className="gallery__gap" />
      <Setting name="Hidden lines" note="Dashed where an edge is behind a face.">
        <Switch checked={hidden} label="Hidden lines" onChange={setHidden} />
      </Setting>
      <div className="gallery__gap" />
      <Buttons>
        <Button>Cancel</Button>
        <Button variant="primary">Done</Button>
      </Buttons>
    </Panel>
  );
}

function Loose() {
  return (
    <div className="gallery__loose">
      <span className="bz-pill">
        Click the faces that are held in place. <Key>Esc</Key>
      </span>
      <div className="gallery__row">
        <Button variant="primary">Export</Button>
        <Button>Cancel</Button>
        <Button variant="quiet">Not now</Button>
        <Button variant="danger">Delete</Button>
        <Button disabled>Disabled</Button>
      </div>
    </div>
  );
}

export function SystemGallery() {
  useCombination();
  return (
    <main className="gallery">
      <ItemsPanel />
      <HistoryPanel />
      <div className="gallery__column">
        <InspectorPanel />
        <Loose />
      </div>
      <GalleryOverlays />
    </main>
  );
}
