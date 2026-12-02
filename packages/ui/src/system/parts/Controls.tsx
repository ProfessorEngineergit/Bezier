/**
 * Buttons, choices and fields: every control a panel needs, drawn by `system.css`. A panel never
 * styles a control itself; if a panel needs something that is not here, it is added here first.
 */

import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useRef,
} from 'react';
import { cx, Icon } from './Panel.js';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  /** `primary` is the one main action of a view; `quiet` has no fill; `danger` deletes. */
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  icon?: ReactNode;
}

export function Button({ variant = 'secondary', icon, children, className, ...rest }: ButtonProps) {
  return (
    <button
      className={cx('bz-button', className)}
      data-variant={variant === 'secondary' ? undefined : variant}
      type="button"
      {...rest}
    >
      {icon !== undefined && <Icon>{icon}</Icon>}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  /** What it does, in words: the accessible name and the tooltip. */
  label: string;
  children: ReactNode;
  pressed?: boolean;
}

export function IconButton({ label, children, pressed, className, ...rest }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      aria-pressed={pressed}
      className={cx('bz-icon-button', className)}
      data-tip={label}
      type="button"
      {...rest}
    >
      <Icon>{children}</Icon>
    </button>
  );
}

/** Buttons in a row at the end of a panel or dialog; the main action last. */
export function Buttons({ children }: { children: ReactNode }) {
  return <div className="bz-buttons">{children}</div>;
}

export interface SegmentProps<T extends string> {
  label: string;
  value: T;
  options: readonly {
    value: T;
    label: ReactNode;
    disabled?: boolean;
    /** The option's name when its label is not text (a colour): read out and shown as its tip. */
    name?: string;
  }[];
  onChange: (value: T) => void;
  className?: string;
  /**
   * `list` stacks the choices, each with room for a second line saying what it does; the band is for
   * two to four short words.
   */
  kind?: 'band' | 'list';
}

/**
 * Two to four short choices, one of them on: a radio group drawn as one band. Arrows move and
 * choose, Tab enters on the chosen one.
 */
export function Segment<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  kind = 'band',
}: SegmentProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const usable = options.filter((o) => !o.disabled);
    const at = usable.findIndex((o) => o.value === value);
    const next = usable[(at + step + usable.length) % usable.length];
    if (next === undefined) return;
    onChange(next.value);
    group.current?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div
      aria-label={label}
      className={cx('bz-segment', className)}
      data-kind={kind === 'band' ? undefined : kind}
      onKeyDown={key}
      ref={group}
      role="radiogroup"
    >
      {options.map((option) => (
        // biome-ignore lint/a11y/useSemanticElements: a radio drawn as a band segment; a native radio cannot take this shape in every engine
        <button
          aria-checked={option.value === value}
          aria-label={option.name}
          className="bz-segment__option"
          data-tip={option.name}
          data-value={option.value}
          disabled={option.disabled}
          key={option.value}
          onClick={() => onChange(option.value)}
          role="radio"
          tabIndex={option.value === value ? 0 : -1}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, checked, onChange, disabled }: SwitchProps) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className="bz-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' && !checked) onChange(true);
        if (event.key === 'ArrowLeft' && checked) onChange(false);
      }}
      role="switch"
      type="button"
    />
  );
}

/** A setting: name (and a sentence) left, its control right, on the row edges. */
export function Setting({
  name,
  note,
  children,
}: {
  name: ReactNode;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="bz-setting">
      <span className="bz-setting__name">
        {name}
        {note !== undefined && <span className="bz-setting__note">{note}</span>}
      </span>
      {children}
    </div>
  );
}

/** Controls in columns, each with its name above. */
export function Fields({ columns = 1, children }: { columns?: number; children: ReactNode }) {
  return (
    <div className="bz-fields" style={{ ['--columns' as string]: columns }}>
      {children}
    </div>
  );
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Enter keeps: called with the value. */
  onEnter?: (value: string) => void;
  icon?: ReactNode;
  /** Shown at the end of the field, on the trailing edge. */
  trail?: ReactNode;
}

/** A line of text. The page's shortcuts stay out while typing. */
export function TextField({
  label,
  value,
  onChange,
  onEnter,
  icon,
  trail,
  className,
  onKeyDown,
  ...rest
}: TextFieldProps) {
  return (
    <span className={cx('bz-field', className)}>
      {icon !== undefined && <Icon>{icon}</Icon>}
      <input
        aria-label={label}
        className="bz-field__input"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter') onEnter?.(value);
          onKeyDown?.(event);
        }}
        value={value}
        {...rest}
      />
      {trail}
    </span>
  );
}

/** A search: the lens on the icon column, Escape empties, then leaves. */
export function SearchField({
  label = 'Search',
  value,
  onChange,
  placeholder,
  trail,
  icon,
  inputRef,
  onKeyDown,
  shortcut,
  className,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  trail?: ReactNode;
  icon: ReactNode;
  inputRef?: React.Ref<HTMLInputElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /** The key that focuses the field from anywhere on its page, announced to screen readers. */
  shortcut?: string;
  className?: string;
}) {
  return (
    <span className={cx('bz-field', 'bz-search', className)}>
      <Icon>{icon}</Icon>
      <input
        aria-keyshortcuts={shortcut}
        aria-label={label}
        className="bz-field__input"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') {
            if (value !== '') {
              event.preventDefault();
              onChange('');
            } else event.currentTarget.blur();
          }
          onKeyDown?.(event);
        }}
        placeholder={placeholder}
        ref={inputRef}
        type="search"
        value={value}
      />
      {trail}
    </span>
  );
}

/** A key, as on the keyboard: in hints and next to commands. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className="bz-key">{children}</kbd>;
}
