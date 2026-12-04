/**
 * Lists and rows: one row for every list in the app (items, history, sheets, studies, settings
 * sections), so selection, hover, renaming and the trailing column behave the same everywhere.
 */

import {
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cx, Icon } from './Panel.js';

export interface ListProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  /** `tree` for nested lists (items), `listbox` for flat ones. */
  kind?: 'tree' | 'listbox';
  children: ReactNode;
}

export function List({ label, kind = 'listbox', children, className, ...rest }: ListProps) {
  return (
    // Two literal roles rather than one from a variable, so the checker sees what the label belongs to.
    kind === 'tree' ? (
      <div aria-label={label} className={cx('bz-list', className)} role="tree" {...rest}>
        {children}
      </div>
    ) : (
      <div aria-label={label} className={cx('bz-list', className)} role="listbox" {...rest}>
        {children}
      </div>
    )
  );
}

export interface GroupProps {
  title: ReactNode;
  /** Shown on the trailing edge: a count, a button. */
  trail?: ReactNode;
  /** When given, the heading opens and closes the group, with a chevron on the trailing edge. */
  open?: boolean;
  onToggle?: () => void;
}

export function Group({ title, trail, open, onToggle }: GroupProps) {
  const content = (
    <>
      <span className="bz-group__title">{title}</span>
      {trail}
      {open !== undefined && <span className="bz-chevron" data-open={open ? '' : undefined} />}
    </>
  );
  if (onToggle === undefined) {
    return (
      <div className="bz-group" role="presentation">
        {content}
      </div>
    );
  }
  return (
    <div role="presentation">
      <button aria-expanded={open} className="bz-group" onClick={onToggle} type="button">
        {content}
      </button>
    </div>
  );
}

export interface RowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  name: ReactNode;
  icon?: ReactNode;
  /** Quiet trailing content (a count, an initial). Actions replace it on hover and selection. */
  trail?: ReactNode;
  /** Buttons shown on hover, focus and selection, in the trailing column. */
  actions?: ReactNode;
  /** Always shown at the very end of the trailing column, after the actions: a folder's chevron. */
  end?: ReactNode;
  depth?: number;
  selected?: boolean;
  /** Hidden, after the playhead, or otherwise not in effect. */
  dim?: boolean;
  /** Something is being dragged onto this row. */
  drop?: boolean;
  /** Shows a field in place of the name. Enter or leaving keeps it, Escape puts it back. */
  renaming?: boolean;
  renameValue?: string;
  /** What leaving the field does: keep the name (the default), or cancel as Escape does. */
  renameOnBlur?: 'keep' | 'cancel';
  onRename?: (name: string | null) => void;
}

export function Row({
  name,
  icon,
  trail,
  actions,
  end,
  depth = 0,
  selected = false,
  dim = false,
  drop = false,
  renaming = false,
  renameValue,
  renameOnBlur = 'keep',
  onRename,
  className,
  style,
  ...rest
}: RowProps) {
  // The row is named by its name, not by every button in its trailing column.
  const nameId = useId();
  const named = rest['aria-label'] === undefined && !renaming;
  return (
    <div
      aria-labelledby={named ? nameId : undefined}
      aria-selected={selected}
      className={cx('bz-row', className)}
      data-dim={dim ? '' : undefined}
      data-drop={drop ? '' : undefined}
      role="option"
      style={{ ...style, ['--depth' as string]: depth }}
      tabIndex={selected ? 0 : -1}
      {...rest}
    >
      {icon !== undefined && <Icon className="bz-row__icon">{icon}</Icon>}
      {renaming ? (
        <RenameField
          initial={renameValue ?? (typeof name === 'string' ? name : '')}
          onBlur={renameOnBlur}
          onDone={onRename}
        />
      ) : (
        <span className="bz-row__name" id={nameId}>
          {name}
        </span>
      )}
      {(trail !== undefined || actions !== undefined || end !== undefined) && (
        <span className="bz-row__trail">
          {trail !== undefined && <span className="bz-row__quiet">{trail}</span>}
          {actions !== undefined && <span className="bz-row__actions">{actions}</span>}
          {end}
        </span>
      )}
    </div>
  );
}

function RenameField({
  initial,
  onBlur,
  onDone,
}: {
  initial: string;
  onBlur: 'keep' | 'cancel';
  onDone: ((name: string | null) => void) | undefined;
}) {
  const [value, setValue] = useState(initial);
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  // Before the frame is painted, so no key typed in between goes past the field to the list.
  useLayoutEffect(() => {
    const el = field.current;
    if (el === null) return;
    el.focus();
    el.select();
  }, []);
  const finish = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    // An empty name is a slip, not a rename.
    onDone?.(name === null || name.trim() === '' ? null : name.trim());
  };
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    // The page's shortcuts stay out while a name is typed.
    event.stopPropagation();
    if (event.key === 'Enter') finish(value);
    if (event.key === 'Escape') finish(null);
  };
  return (
    <input
      aria-label="Name"
      className="bz-row__rename"
      onBlur={() => finish(onBlur === 'keep' ? value : null)}
      onChange={(event) => setValue(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={key}
      ref={field}
      value={value}
    />
  );
}
