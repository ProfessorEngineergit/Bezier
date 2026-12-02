/**
 * The one menu: title bar menus, right-click menus, a row's "…", dropdowns and submenus.
 *
 * It grows from its trigger and flips instead of being cut off; it is drawn into the body, so no
 * panel clips it. Groups are set apart by space, never lines, and a dangerous action comes last.
 * A submenu stays open while the pointer travels toward it through the safe triangle, and closes
 * only after two moves outside it, so a diagonal that droops a little does not lose it. Keys: arrows
 * move, Enter and Space choose, → opens a submenu and ← closes it, a letter jumps, Escape closes the
 * topmost menu (`layers.ts`) and focus goes back to the trigger.
 */

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useLayer } from '../layers.js';
import { inSafeTriangle, placeMenu, placeSubmenu, type Rect } from '../logic/place.js';
import { Icon } from './Panel.js';

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** As it is pressed, for example "⌘D". */
  shortcut?: string | undefined;
  /** Why it cannot be chosen now. Shown as its tooltip, so a grey item still explains itself. */
  disabled?: string | boolean | undefined;
  danger?: boolean | undefined;
  /** A tick in the icon column: for a choice that is on, or the current value of a dropdown. */
  checked?: boolean | undefined;
  run?: (() => void) | undefined;
  /** A submenu. */
  items?: readonly MenuGroup[] | undefined;
  /** The submenu is a long list with a search field; this is its placeholder. */
  search?: string | undefined;
  /** A quiet second line: what the choice is for ("For 3D printing"). */
  note?: string | undefined;
  /**
   * Choosing it leaves the menu open: a setting chosen on the way (a mesh detail, the bodies to
   * export). Several can be ticked one after another, in a submenu too.
   */
  keepOpen?: boolean | undefined;
  /** The item became the lit one, by pointer or keyboard: to preview what it would pick. */
  onFocus?: (() => void) | undefined;
}

export interface MenuGroup {
  /** A quiet heading over the group, not clickable. */
  label?: string;
  /** One of its ticked items is the current choice (a workspace, a unit), not several on at once. */
  radio?: boolean;
  items: readonly MenuItem[];
}

export interface MenuProps {
  label: string;
  groups: readonly MenuGroup[];
  /** The trigger's box, or the pointer for a right-click. */
  anchor: Rect | { x: number; y: number; right?: never };
  onClose: () => void;
  /** Focus the first item at once: when the menu was opened from the keyboard. */
  focusFirst?: boolean;
  /** At least the trigger's width: a dropdown's menu is never narrower than the dropdown. */
  minWidth?: number;
  /** Set for a submenu: placed beside its item, and ← closes it. */
  submenuOf?: Rect;
  /**
   * What opened the menu, to give focus back to. WebKit does not focus a clicked button, so the
   * element that had focus is not always the trigger.
   */
  trigger?: Element | null;
  /** Set for a submenu: closes the whole chain once an item in it is chosen. */
  closeAll?: () => void;
  /**
   * A field at the top that narrows the items as one types, for a long list (the bodies of a
   * project). Its text is the field's placeholder.
   */
  search?: string | undefined;
}

const EDGE = 8;
/** Moves outside the safe triangle before another item takes over from an open submenu. */
const MOVES_TO_CLOSE = 2;

const usable = (item: MenuItem) => !item.disabled;
const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

export function Menu({
  label,
  groups,
  anchor,
  onClose,
  focusFirst = false,
  minWidth,
  submenuOf,
  trigger,
  closeAll,
  search,
}: MenuProps) {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const shown =
    search === undefined || query.trim() === ''
      ? groups
      : groups
          .map((group) => ({
            ...group,
            items: group.items.filter((item) =>
              item.label.toLowerCase().includes(query.trim().toLowerCase()),
            ),
          }))
          .filter((group) => group.items.length > 0);
  const opener = useRef<Element | null>(null);
  const [place, setPlace] = useState<{ x: number; y: number; up: boolean; left: boolean } | null>(
    null,
  );
  const [sub, setSub] = useState<{ id: string; rect: Rect; keyboard: boolean } | null>(null);
  const exitPoint = useRef<{ x: number; y: number } | null>(null);
  const outside = useRef(0);

  /**
   * Closes the menu and, for a top-level menu, puts focus back on its trigger at once: not after
   * the next frame, when keys typed in between would reach the page's shortcuts.
   */
  const closeNow = () => {
    const back = opener.current;
    const active = document.activeElement;
    const inMenu =
      active === null || active === document.body || active.closest('.bz-menu') !== null;
    if (
      submenuOf === undefined &&
      inMenu &&
      back instanceof HTMLElement &&
      document.contains(back)
    ) {
      back.focus({ preventScroll: true });
    }
    onClose();
  };

  useLayer('menu', true, () => {
    closeNow();
    return true;
  });

  // Remember what opened the menu, and give focus back to it when the menu goes. Read once, on open.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the trigger is read once, on open
  useEffect(() => {
    opener.current = submenuOf === undefined ? (trigger ?? document.activeElement) : null;
    return () => {
      const back = opener.current;
      // Only when focus was still in the menu (it is on the body once the menu is gone): a choice
      // that moved focus on purpose (a name field to type in) keeps it there.
      const lost = document.activeElement === null || document.activeElement === document.body;
      if (lost && back instanceof HTMLElement && document.contains(back))
        back.focus({ preventScroll: true });
    };
  }, [submenuOf]);

  // Placed once, when the menu opens; it does not follow a trigger that moves afterwards.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once on open, see above
  useLayoutEffect(() => {
    const el = root.current;
    if (el === null) return;
    const size = { width: el.offsetWidth, height: el.offsetHeight };
    const view = { width: window.innerWidth, height: window.innerHeight };
    const p =
      submenuOf === undefined
        ? placeMenu(anchor, size, view, EDGE)
        : placeSubmenu(submenuOf, size, view, EDGE);
    setPlace({ x: p.x, y: p.y, up: p.flippedY, left: p.flippedX });
  }, []);

  // Focus once the menu is placed: an element still hidden cannot take focus.
  const placed = place !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, when the menu shows
  useEffect(() => {
    if (!placed) return;
    if (search !== undefined) field.current?.focus({ preventScroll: true });
    else if (focusFirst) items()[0]?.focus({ preventScroll: true });
    else root.current?.focus({ preventScroll: true });
  }, [placed]);

  // A press anywhere outside every open menu closes this one (and its parent closes itself).
  useEffect(() => {
    const down = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.bz-menu') !== null) return;
      // A press on the trigger is left to its click, which closes the menu: closing it here
      // would let that click open it again.
      if (event.target instanceof Node && trigger?.contains(event.target) === true) return;
      onClose();
    };
    window.addEventListener('pointerdown', down, true);
    return () => window.removeEventListener('pointerdown', down, true);
  }, [onClose, trigger]);

  const items = useCallback(
    () => [
      ...(root.current?.querySelectorAll<HTMLElement>(
        ':scope > .bz-menu__list > .bz-menu__group > .bz-menu__item',
      ) ?? []),
    ],
    [],
  );

  const choose = (item: MenuItem, element: HTMLElement, keyboard: boolean) => {
    if (!usable(item)) return;
    if (item.items !== undefined) {
      setSub({ id: item.id, rect: besideMenu(element), keyboard });
      return;
    }
    if (item.keepOpen) {
      // A setting chosen on the way: the menu stays, so the next one can be ticked at once.
      item.run?.();
      return;
    }
    // A choice ends the whole menu, not only the submenu it was in.
    (closeAll ?? closeNow)();
    item.run?.();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Keys inside the menu are the menu's.
    event.stopPropagation();
    const list = items();
    // In the search field, only the arrows and Enter leave it; everything else is typing.
    if (event.target === field.current) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        list[0]?.focus({ preventScroll: true });
      } else if (event.key === 'Enter') {
        const first = list[0];
        const item = first === undefined ? undefined : find(shown, first.dataset.id ?? '');
        if (first !== undefined && item !== undefined) {
          event.preventDefault();
          choose(item, first, true);
        }
      }
      return;
    }
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      list[(index + list.length) % list.length]?.focus({ preventScroll: true });
    };
    switch (event.key) {
      case 'ArrowDown':
        go(at + 1);
        return;
      case 'ArrowUp':
        go(at < 0 ? list.length - 1 : at - 1);
        return;
      case 'Home':
        go(0);
        return;
      case 'End':
        go(list.length - 1);
        return;
      case 'ArrowLeft':
        if (submenuOf !== undefined) {
          event.preventDefault();
          onClose();
        }
        return;
      case 'ArrowRight':
      case 'Enter':
      case ' ': {
        const element = list[at];
        const item = element === undefined ? undefined : find(shown, element.dataset.id ?? '');
        if (element === undefined || item === undefined) return;
        if (event.key === 'ArrowRight' && item.items === undefined) return;
        event.preventDefault();
        choose(item, element, true);
        return;
      }
      default:
        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
          const letter = event.key.toLowerCase();
          const start = at + 1;
          for (let i = 0; i < list.length; i++) {
            const candidate = list[(start + i) % list.length];
            if (candidate?.textContent?.trim().toLowerCase().startsWith(letter)) {
              go((start + i) % list.length);
              return;
            }
          }
        }
    }
  };

  /** Hovering an item: it takes focus; it opens its submenu, unless the pointer is on its way to
   *  an open one. */
  const hover = (item: MenuItem, event: ReactPointerEvent<HTMLButtonElement>) => {
    const element = event.currentTarget;
    const point = { x: event.clientX, y: event.clientY };
    if (sub !== null && sub.id !== item.id && exitPoint.current !== null) {
      const subRect = document
        .querySelector(`.bz-menu[data-parent="${CSS.escape(sub.id)}"]`)
        ?.getBoundingClientRect();
      if (subRect !== undefined && inSafeTriangle(point, exitPoint.current, subRect)) {
        outside.current = 0;
        return;
      }
      outside.current += 1;
      if (outside.current < MOVES_TO_CLOSE) return;
    }
    outside.current = 0;
    element.focus({ preventScroll: true });
    if (item.items !== undefined && usable(item)) {
      setSub({ id: item.id, rect: besideMenu(element), keyboard: false });
    } else if (sub !== null && sub.id !== item.id) {
      setSub(null);
    }
  };

  const open = sub === null ? undefined : find(shown, sub.id);

  return createPortal(
    <>
      <div
        aria-label={label}
        className="bz-menu"
        data-left={place?.left ? '' : undefined}
        data-parent={submenuOf === undefined ? undefined : 'sub'}
        data-up={place?.up ? '' : undefined}
        // Drawn into the body, but React still bubbles its events to the component that opened it:
        // a card or row that starts a drag on a press would take the click from the item.
        onClick={stop}
        onContextMenu={stop}
        onDoubleClick={stop}
        onKeyDown={onKeyDown}
        onPointerDown={stop}
        ref={root}
        role="menu"
        style={{
          left: place?.x ?? 0,
          top: place?.y ?? 0,
          // A phone may be narrower than the width asked for; the window wins.
          minWidth:
            minWidth === undefined
              ? undefined
              : `min(${String(minWidth)}px, 100vw - ${String(2 * EDGE)}px)`,
          visibility: place === null ? 'hidden' : undefined,
        }}
        tabIndex={-1}
      >
        {search !== undefined && (
          <div className="bz-menu__search" role="none">
            <input
              aria-label={search}
              className="bz-menu__search-input"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={search}
              ref={field}
              type="search"
              value={query}
            />
          </div>
        )}
        <div className="bz-menu__list" role="none">
          {shown.length === 0 && <div className="bz-menu__empty">Nothing called that</div>}
          {shown.map((group, g) => (
            <div className="bz-menu__group" key={group.label ?? `group-${String(g)}`} role="none">
              {group.label !== undefined && <div className="bz-menu__heading">{group.label}</div>}
              {group.items.map((item) => (
                <MenuButton
                  checked={item.checked}
                  radio={group.radio === true}
                  disabled={!usable(item)}
                  expanded={item.items === undefined ? undefined : sub?.id === item.id}
                  item={item}
                  key={item.id}
                  onChoose={(element) => choose(item, element, false)}
                  onLeave={(point) => {
                    if (sub?.id === item.id) exitPoint.current = point;
                  }}
                  onMove={(event) => hover(item, event)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      {open?.items !== undefined && sub !== null && (
        <SubmenuFrame id={sub.id}>
          <Menu
            anchor={sub.rect}
            focusFirst={sub.keyboard}
            groups={open.items}
            label={open.label}
            search={open.search}
            onClose={() => {
              setSub(null);
              root.current
                ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(sub.id)}"]`)
                ?.focus({ preventScroll: true });
            }}
            closeAll={closeAll ?? closeNow}
            submenuOf={sub.rect}
          />
        </SubmenuFrame>
      )}
    </>,
    document.body,
  );
}

/** One item: a radio or checkbox item when it carries a tick, a plain item otherwise. */
function MenuButton({
  item,
  checked,
  radio,
  disabled,
  expanded,
  onChoose,
  onLeave,
  onMove,
}: {
  item: MenuItem;
  checked: boolean | undefined;
  radio: boolean;
  disabled: boolean;
  expanded: boolean | undefined;
  onChoose: (element: HTMLElement) => void;
  onLeave: (point: { x: number; y: number }) => void;
  onMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  const shared = {
    'aria-disabled': disabled ? true : undefined,
    'aria-expanded': expanded,
    'aria-haspopup': item.items === undefined ? undefined : ('menu' as const),
    className: 'bz-menu__item',
    'data-note': item.note === undefined ? undefined : '',
    'data-danger': item.danger ? '' : undefined,
    'data-id': item.id,
    'data-tip': typeof item.disabled === 'string' ? item.disabled : undefined,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => onChoose(event.currentTarget),
    onPointerLeave: (event: ReactPointerEvent<HTMLButtonElement>) =>
      onLeave({ x: event.clientX, y: event.clientY }),
    onPointerMove: onMove,
    onFocus: item.onFocus,
    tabIndex: -1,
    type: 'button' as const,
  };
  const content = (
    <>
      <span className="bz-menu__mark">
        {checked ? (
          <span className="bz-menu__tick" />
        ) : (
          item.icon !== undefined && <Icon>{item.icon}</Icon>
        )}
      </span>
      {item.note === undefined ? (
        <span className="bz-menu__label">{item.label}</span>
      ) : (
        <span className="bz-menu__text">
          <span className="bz-menu__label">{item.label}</span>
          <span className="bz-menu__note">{item.note}</span>
        </span>
      )}
      {item.shortcut !== undefined && <span className="bz-menu__key">{item.shortcut}</span>}
      {item.items !== undefined && <span className="bz-chevron" />}
    </>
  );
  if (checked === undefined) {
    return (
      <button role="menuitem" {...shared}>
        {content}
      </button>
    );
  }
  return radio ? (
    <button aria-checked={checked} role="menuitemradio" {...shared}>
      {content}
    </button>
  ) : (
    <button aria-checked={checked} role="menuitemcheckbox" {...shared}>
      {content}
    </button>
  );
}

/** Marks the submenu with its parent item, for the safe-triangle lookup. */
function SubmenuFrame({ id, children }: { id: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const menus = document.querySelectorAll('.bz-menu[data-parent="sub"]');
    const last = menus[menus.length - 1];
    last?.setAttribute('data-parent', id);
  });
  return <>{children}</>;
}

/**
 * Where a submenu opens: level with its item, beside the whole menu, so a submenu that flips to the
 * left never covers the menu's own text.
 */
function besideMenu(item: HTMLElement): Rect {
  const own = item.getBoundingClientRect();
  const menu = item.closest('.bz-menu')?.getBoundingClientRect() ?? own;
  return { left: menu.left, right: menu.right, top: own.top, bottom: own.bottom };
}

function find(groups: readonly MenuGroup[], id: string): MenuItem | undefined {
  for (const group of groups) {
    const hit = group.items.find((item) => item.id === id);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

/**
 * A menu opened by a right-click or a "…" button. `open` takes the event (its pointer, or its
 * target's box when it came from the keyboard) and the groups; render `element` anywhere.
 */
export function useMenu(label: string) {
  const [state, setState] = useState<{
    groups: readonly MenuGroup[];
    anchor: Rect | { x: number; y: number; right?: never };
    keyboard: boolean;
    trigger: Element;
    label: string;
  } | null>(null);
  /** The button the menu is open from, so a second click on it closes the menu. */
  const opened = useRef<Element | null>(null);
  opened.current = state?.trigger ?? null;
  const open = useCallback(
    (
      event: {
        clientX: number;
        clientY: number;
        currentTarget: Element;
        detail?: number;
        type?: string;
      },
      groups: readonly MenuGroup[],
      /** Names this opening, when the menu belongs to one thing ("Extrude in the history"). */
      named?: string,
    ) => {
      // A second click on the button that opened it closes it.
      if (event.type === 'click' && opened.current === event.currentTarget) {
        setState(null);
        return;
      }
      const fromKeyboard = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
      // A right-click opens at the pointer; a button ("…") opens from the button, as a dropdown does.
      const anchor =
        fromKeyboard || event.type !== 'contextmenu'
          ? event.currentTarget.getBoundingClientRect()
          : { x: event.clientX, y: event.clientY };
      setState({
        groups,
        anchor,
        keyboard: fromKeyboard,
        trigger: event.currentTarget,
        label: named ?? label,
      });
    },
    [label],
  );
  const close = useCallback(() => setState(null), []);
  const element =
    state === null ? null : (
      <Menu
        anchor={state.anchor}
        focusFirst={state.keyboard}
        groups={state.groups}
        label={state.label}
        onClose={close}
        trigger={state.trigger}
      />
    );
  return { open, close, element, isOpen: state !== null };
}
