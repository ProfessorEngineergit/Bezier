/**
 * Dropdown, dialog and the hint pill: the floating parts besides the menu (`Menu.tsx`).
 */

import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLayer } from '../layers.js';
import { Key } from './Controls.js';
import { Menu } from './Menu.js';
import { cx, Icon } from './Panel.js';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: string | boolean;
  /** A heading the option is listed under; options of one group must be next to each other. */
  group?: string;
}

function groupsOf<T extends string>(options: readonly DropdownOption<T>[]) {
  const groups: { label: string | undefined; options: DropdownOption<T>[] }[] = [];
  for (const option of options) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last.label === option.group) last.options.push(option);
    else groups.push({ label: option.group, options: [option] });
  }
  return groups;
}

/**
 * A choice from a list too long for a segment. Looks like a field with a chevron on the trailing
 * edge; opens the system menu with the current value ticked. Replaces a native select, which draws
 * differently in every engine and cannot follow a look.
 */
export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  disabled = false,
  face,
}: {
  label: string;
  value: T;
  options: readonly DropdownOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
  /**
   * Draws the trigger instead of the field, where a dropdown sits in a cell of its own shape (an
   * inspector parameter). The menu is the system's either way.
   */
  face?: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<{ keyboard: boolean } | null>(null);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <button
        aria-expanded={open !== null}
        aria-haspopup="menu"
        aria-label={`${label}: ${current?.label ?? ''}`}
        className={face === undefined ? cx('bz-field', 'bz-dropdown', className) : className}
        disabled={disabled}
        onClick={(event) => setOpen(open === null ? { keyboard: event.detail === 0 } : null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen({ keyboard: true });
          }
        }}
        onPointerDown={(event) => {
          // A press on the open dropdown closes it; without this the menu's outside-press would
          // close it and the click would open it again.
          if (open !== null) event.stopPropagation();
        }}
        ref={button}
        type="button"
      >
        {face ?? (
          <>
            {current?.icon !== undefined && <Icon>{current.icon}</Icon>}
            <span className="bz-dropdown__value">{current?.label}</span>
            <span className="bz-chevron" data-open="" />
          </>
        )}
      </button>
      {open !== null && button.current !== null && (
        <Menu
          anchor={button.current.getBoundingClientRect()}
          focusFirst={open.keyboard}
          groups={groupsOf(options).map((group) => ({
            ...(group.label === undefined ? {} : { label: group.label }),
            radio: true,
            items: group.options.map((option) => ({
              id: option.value,
              label: option.label,
              icon: option.icon,
              disabled: option.disabled,
              checked: option.value === value,
              run: () => onChange(option.value),
            })),
          }))}
          label={label}
          minWidth={button.current.offsetWidth}
          onClose={() => setOpen(null)}
          // A long list (sizes, fonts) gets a field to find its entry by name.
          search={options.length > 12 ? `Find ${label.toLowerCase()}` : undefined}
          trigger={button.current}
        />
      )}
    </>
  );
}

/**
 * A dialog: a panel over a scrim, its title on the icon column, the main action last. It belongs to
 * the screen it was opened on (`layers.ts`), so it closes when the person leaves that screen.
 * Focus moves in and stays in until it closes, then goes back.
 */
/**
 * A dialog follows its content's height with a short glide instead of jumping, when a choice in it
 * shows or hides more (Share's "Can edit" and "Can view and comment"). The body gets the content's
 * height in pixels, since a height of `auto` cannot be animated in every engine. The first height
 * is set without the glide, so the dialog opens at its size.
 */
function useSmoothHeight(
  body: RefObject<HTMLDivElement | null>,
  content: RefObject<HTMLDivElement | null>,
): void {
  useEffect(() => {
    const outer = body.current;
    const inner = content.current;
    if (outer === null || inner === null) return;
    const padding = () => {
      const style = getComputedStyle(outer);
      return Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    };
    outer.style.height = `${inner.offsetHeight + padding()}px`;
    const observer = new ResizeObserver(() => {
      outer.dataset.gliding = '';
      outer.style.height = `${inner.offsetHeight + padding()}px`;
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, [body, content]);
}

export function Dialog({
  label,
  title,
  children,
  actions,
  onClose,
  width,
  trigger,
  alert = false,
  className,
}: {
  label: string;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onClose: () => void;
  width?: number;
  /** What opened it, to give focus back to (WebKit does not focus a clicked button). */
  trigger?: Element | null;
  /**
   * A question before something that cannot be undone: announced at once (`alertdialog`), and
   * focus starts on the first action, which is the safe one.
   */
  alert?: boolean;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useSmoothHeight(body, content);
  // A body taller than the dialog fades out at its foot while more lies below, like a panel's list.
  useEffect(() => {
    const view = body.current;
    const inner = content.current;
    if (view === null || inner === null) return;
    const mark = () => {
      const more = view.scrollHeight - view.scrollTop - view.clientHeight > 1;
      if (more) view.dataset.moreBelow = '';
      else delete view.dataset.moreBelow;
    };
    // Only the content is observed: the body's own height is set from useSmoothHeight's observer,
    // and observing it too reports a resize loop. Its glide and the window settle it instead.
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(mark);
    };
    const sizes = new ResizeObserver(later);
    sizes.observe(inner);
    view.addEventListener('scroll', mark, { passive: true });
    view.addEventListener('transitionend', mark);
    window.addEventListener('resize', later);
    mark();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.removeEventListener('scroll', mark);
      view.removeEventListener('transitionend', mark);
      window.removeEventListener('resize', later);
    };
  }, []);
  useLayer(
    'dialog',
    true,
    () => {
      onClose();
      return true;
    },
    { screen: true },
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus moves in once, when it opens
  useEffect(() => {
    const back = trigger ?? document.activeElement;
    const first = alert
      ? panel.current?.querySelector<HTMLElement>('.bz-dialog__actions button')
      : panel.current?.querySelector<HTMLElement>(
          '.bz-dialog__body input, .bz-dialog__body button:not([disabled]), .bz-dialog__body [tabindex]:not([tabindex="-1"]), .bz-dialog__actions button',
        );
    (first ?? panel.current)?.focus({ preventScroll: true });
    return () => {
      // Only when focus was still in the dialog: an action that moved it on purpose keeps it.
      const lost = document.activeElement === null || document.activeElement === document.body;
      if (lost && back instanceof HTMLElement && document.contains(back)) {
        back.focus({ preventScroll: true });
      }
    };
  }, []);
  const trap = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab' || panel.current === null) return;
    const focusable = [
      ...panel.current.querySelectorAll<HTMLElement>(
        'input:not([disabled]), button:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) return;
    // Every step is moved here, not only the wrap: WebKit does not stop on buttons with Tab.
    event.preventDefault();
    const at = focusable.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = at < 0 ? (event.shiftKey ? focusable.length - 1 : 0) : at + step;
    focusable[(next + focusable.length) % focusable.length]?.focus();
  };
  // Two literal roles rather than one from a variable, so the checker sees each one.
  const inside = (
    <>
      <header className="bz-panel__head">
        <h2 className="bz-panel__title">{title}</h2>
      </header>
      <div className="bz-dialog__body" ref={body}>
        <div className="bz-dialog__content" ref={content}>
          {children}
        </div>
      </div>
      {actions !== undefined && <div className="bz-buttons bz-dialog__actions">{actions}</div>}
    </>
  );
  return createPortal(
    <div className="bz-dialog-layer">
      <button
        aria-label="Close"
        className="bz-scrim"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      {alert ? (
        <div
          aria-label={label}
          aria-modal="true"
          className={cx('bz-panel', 'bz-dialog', className)}
          onKeyDown={trap}
          ref={panel}
          role="alertdialog"
          style={width === undefined ? undefined : { width }}
          tabIndex={-1}
        >
          {inside}
        </div>
      ) : (
        <div
          aria-label={label}
          aria-modal="true"
          className={cx('bz-panel', 'bz-dialog', className)}
          onKeyDown={trap}
          ref={panel}
          role="dialog"
          style={width === undefined ? undefined : { width }}
          tabIndex={-1}
        >
          {inside}
        </div>
      )}
    </div>,
    document.body,
  );
}

/** One line over the canvas: what to do now, and the key that leaves. */
export function HintPill({
  children,
  keyLabel = 'Esc',
}: {
  children: ReactNode;
  keyLabel?: string | null;
}) {
  return (
    <output className="bz-pill bz-hint">
      <span>{children}</span>
      {keyLabel !== null && <Key>{keyLabel}</Key>}
    </output>
  );
}

/*
 * The bar at the foot of the canvas. Only one shows: a tool's bar, a hint, Nib's question. A newer
 * one replaces the older, which comes back when the newer goes, so two bars never lie on top of
 * each other.
 */
type Listener = () => void;
let bars: { id: string; node: ReactNode; order: number }[] = [];
let barOrder = 0;
const barListeners = new Set<Listener>();

function emit() {
  for (const listener of barListeners) listener();
}

/** Shows `node` in the bottom bar while it is not null. */
export function useBottomBar(id: string, node: ReactNode | null): void {
  useEffect(() => {
    if (node === null) return;
    bars = [...bars.filter((b) => b.id !== id), { id, node, order: ++barOrder }];
    emit();
    return () => {
      bars = bars.filter((b) => b.id !== id);
      emit();
    };
  }, [id, node]);
}

/** Renders the newest bar. Mount it once, where the canvas is. */
export function BottomBar({ className }: { className?: string }) {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    barListeners.add(listener);
    return () => {
      barListeners.delete(listener);
    };
  }, []);
  const top = bars.reduce<(typeof bars)[number] | undefined>(
    (best, bar) => (best === undefined || bar.order > best.order ? bar : best),
    undefined,
  );
  if (top === undefined) return null;
  return (
    <div className={cx('bz-bottom-bar', className)} data-bar={top.id}>
      {top.node}
    </div>
  );
}
