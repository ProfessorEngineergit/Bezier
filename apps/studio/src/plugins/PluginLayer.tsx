/**
 * The editor's side of plugins: the `PluginHost` given to the runtime, and plugin UI. Plugins run
 * in a sandboxed frame and reach the editor only through calls answered here, each checked by the
 * runtime against granted permissions. Renders commands (a rail button with a menu), the plugin
 * panel, and the file read/save prompt.
 */

import './plugins.css';
import { formatRef, type StableRef } from '@bezier/core';
import {
  type Lessons,
  listInstalledPlugins,
  type PluginHost,
  type PluginIdentity,
  type PluginMenuItem,
  PluginRuntime,
  reaches,
  useChannel,
} from '@bezier/lessons';
import { Button, Dialog, IconButton, Menu } from '@bezier/ui/system';
import { useEffect, useMemo, useRef, useState } from 'react';
import { modelSummary } from '../automation/answers.js';
import { live } from '../automation/live.js';
import type { Said } from '../said.js';
import { useDevPlugin } from './dev-plugin.js';
import { frameCss, lookTokens, onLook } from './plugin-look.js';
import { setPluginState } from './plugin-state.js';

interface Command {
  key: number;
  plugin: string;
  title: string;
  run: () => void;
}

interface Ask {
  plugin: string;
  message: string;
  action: string;
  answer: (yes: boolean) => void;
}

/** A menu a plugin asked for, drawn here so it looks like every other menu. */
interface PluginMenu {
  plugin: string;
  items: readonly PluginMenuItem[];
  anchor: DOMRect;
  frame: HTMLIFrameElement;
  answer: (id: string | null) => void;
}

export interface PluginLayerProps {
  lessons: Lessons;
  say: (message: string | Said) => void;
  selected: readonly StableRef[];
  /** Opens project text as a new project owned by the user. */
  open: (project: string, name: string) => Promise<void>;
}

export function PluginLayer(props: PluginLayerProps) {
  // Plugins are beta: on stable none run or show; installed ones stay installed.
  const allowed = reaches(useChannel(), 'beta');
  const latest = useRef(props);
  latest.current = props;
  const [commands, setCommands] = useState<Command[]>([]);
  /** The rail button while its menu is open. The menu follows the commands as plugins reload. */
  const [menuAt, setMenuAt] = useState<HTMLElement | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pluginMenu, setPluginMenu] = useState<PluginMenu | null>(null);
  const openMenu = useRef<PluginMenu | null>(null);
  const panels = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const counter = useRef(0);

  const host = useMemo<PluginHost>(
    () => ({
      snapshot: () => latest.current.lessons.host.snapshot(),
      model: async () => (live.view === null ? null : modelSummary(false)),
      selection: async () => latest.current.selected.map(formatRef),
      openAsProject: (project, name) => latest.current.open(project, name),
      addCommand: (plugin: PluginIdentity, title, run) => {
        counter.current += 1;
        const key = counter.current;
        setCommands((list) => [...list, { key, plugin: plugin.name, title, run }]);
        return () => setCommands((list) => list.filter((command) => command.key !== key));
      },
      confirm: (plugin, message, action) =>
        new Promise<boolean>((resolve) =>
          setAsk({
            plugin: plugin.name,
            message,
            action,
            answer: (yes) => {
              setAsk(null);
              resolve(yes);
            },
          }),
        ),
      pickFile: (accept) =>
        new Promise<File | null>((resolve) => {
          const input = picker.current;
          if (input === null) return resolve(null);
          input.accept = accept;
          input.value = '';
          input.onchange = () => resolve(input.files?.[0] ?? null);
          // Closing the system's dialog without choosing fires `cancel`, not `change`.
          input.oncancel = () => resolve(null);
          input.click();
        }),
      saveFile: (name, data) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(data);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      },
      notify: (plugin, text) => latest.current.say({ title: plugin.name, detail: text }),
      frameCss: () => frameCss(),
      onLook: (listener) => onLook(listener),
      tokens: () =>
        Object.fromEntries(
          Object.entries(lookTokens()).map(([name, value]) => [name.slice(2), value]),
        ),
      menu: (plugin, items, at, frame) =>
        new Promise<string | null>((resolve) => {
          const box = frame.getBoundingClientRect();
          // At the point in the frame, or under the panel's head when the plugin names none.
          const anchor =
            at === null
              ? new DOMRect(box.left, box.top, box.width, 0)
              : new DOMRect(
                  box.left + Math.min(Math.max(at.x, 0), box.width),
                  box.top + Math.min(Math.max(at.y, 0), box.height),
                  0,
                  0,
                );
          // One plugin menu at a time: a new one answers the old with nothing chosen.
          openMenu.current?.answer(null);
          let settled = false;
          const menu: PluginMenu = {
            plugin: plugin.name,
            items,
            anchor,
            frame,
            answer: (id) => {
              if (settled) return;
              settled = true;
              if (openMenu.current === menu) openMenu.current = null;
              setPluginMenu((now) => (now === menu ? null : now));
              resolve(id);
            },
          };
          openMenu.current = menu;
          setPluginMenu(menu);
        }),
      panel: (plugin, frame) => {
        const box = document.createElement('section');
        // The system's panel, built by hand: the frame is moved in, never re-rendered by React.
        box.className = 'bz-panel plugin-panel';
        box.hidden = true;
        box.setAttribute('aria-label', plugin.name);
        const head = document.createElement('header');
        head.className = 'bz-panel__head';
        const title = document.createElement('h2');
        title.className = 'bz-panel__title';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'bz-icon-button';
        close.innerHTML = CLOSE;
        close.setAttribute('aria-label', `Close ${plugin.name}`);
        close.dataset.tip = `Close ${plugin.name}`;
        close.onclick = () => {
          box.hidden = true;
        };
        head.append(title, close);
        box.append(head, frame);
        panels.current?.append(box);
        return {
          show: (text) => {
            title.textContent = text;
            box.hidden = false;
          },
          hide: () => {
            box.hidden = true;
          },
          dispose: () => box.remove(),
        };
      },
    }),
    [],
  );

  useEffect(() => {
    if (!allowed) return;
    const runtime = new PluginRuntime(host, (id, reason) =>
      setPluginState((before) => ({ ...before, stopped: { ...before.stopped, [id]: reason } })),
    );
    setPluginState((before) => ({ ...before, runtime }));
    // Starting takes time and React mounts effects twice in development: a plugin that finishes
    // starting after this runtime was dropped would run beside its second copy.
    let dropped = false;
    listInstalledPlugins()
      .then((installed) => Promise.all(installed.map((plugin) => runtime.start(plugin))))
      .catch((problem: unknown) => console.error('Plugins could not be started.', problem))
      .finally(() => {
        if (dropped) runtime.stopAll();
      });
    return () => {
      dropped = true;
      runtime.stopAll();
      setPluginState((before) => ({ ...before, runtime: null }));
    };
  }, [host, allowed]);

  useDevPlugin(latest.current.say);

  const names = [...new Set(commands.map((command) => command.plugin))];

  return (
    <div className="plugin-layer">
      {commands.length > 0 && (
        <div className="plugin-rail">
          <IconButton
            aria-expanded={menuAt !== null}
            aria-haspopup="menu"
            className="plugin-rail__button"
            label="Plugin commands"
            onClick={(event) => {
              const button = event.currentTarget;
              setMenuAt((open) => (open === null ? button : null));
            }}
          >
            <PluginIcon />
          </IconButton>
          {menuAt !== null && (
            <Menu
              anchor={menuAt.getBoundingClientRect()}
              groups={names.map((name) => ({
                label: name,
                items: commands
                  .filter((command) => command.plugin === name)
                  .map((command) => ({
                    id: String(command.key),
                    label: command.title,
                    run: command.run,
                  })),
              }))}
              label="Plugin commands"
              onClose={() => setMenuAt(null)}
              trigger={menuAt}
            />
          )}
        </div>
      )}
      <div className="plugin-panels" ref={panels} />
      {ask !== null && (
        <Dialog
          actions={
            <>
              <Button onClick={() => ask.answer(false)}>Cancel</Button>
              <Button onClick={() => ask.answer(true)} variant="primary">
                {ask.action}
              </Button>
            </>
          }
          alert
          label={`${ask.plugin} asks`}
          onClose={() => ask.answer(false)}
          title={ask.plugin}
        >
          <p className="bz-dialog__text">{ask.message}</p>
        </Dialog>
      )}
      {pluginMenu !== null && (
        <Menu
          anchor={pluginMenu.anchor}
          groups={[
            {
              label: pluginMenu.plugin,
              items: pluginMenu.items.map((item) => ({
                id: item.id,
                label: item.label,
                disabled: item.disabled === true ? 'Not available now.' : undefined,
                run: () => pluginMenu.answer(item.id),
              })),
            },
          ]}
          label={pluginMenu.plugin}
          // The menu closes before it runs the chosen item; the choice answers first.
          onClose={() => setTimeout(() => pluginMenu.answer(null))}
          trigger={pluginMenu.frame}
        />
      )}
      <input hidden ref={picker} type="file" />
    </div>
  );
}

/** The system's cross, as markup for the hand-built panel head. */
const CLOSE =
  '<span class="bz-icon"><svg aria-hidden="true" fill="none" height="16" viewBox="0 0 16 16" width="16"><path d="M4.5 4.5l7 7m0-7l-7 7" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/></svg></span>';

/** A puzzle piece: the brand's 16 grid, round caps, 1.9 stroke. */
function PluginIcon() {
  return (
    <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 16 16" width="16">
      <path
        d="M6.2 2.6a1.5 1.5 0 0 1 3 0V4h2.3A1.5 1.5 0 0 1 13 5.5v2.2h-1.3a1.5 1.5 0 0 0 0 3H13V13a1.5 1.5 0 0 1-1.5 1.5H9.2v-1.3a1.5 1.5 0 0 0-3 0v1.3H4A1.5 1.5 0 0 1 2.5 13V5.5A1.5 1.5 0 0 1 4 4h2.2z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}
