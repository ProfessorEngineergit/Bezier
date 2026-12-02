/**
 * The building blocks of the Settings pages: group, row, switch, choice, select, note and keycaps.
 * The controls are the design system's (`@bezier/ui/system`), under the names the pages already use.
 */

import { isApple } from '@bezier/ui';
import {
  Dropdown,
  Segment,
  Switch as SystemSwitch,
  TextField as SystemTextField,
} from '@bezier/ui/system';

export function Group({
  label,
  note,
  children,
}: {
  label: string;
  note?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <section className="prefs-group">
      <h2 className="prefs-group__label">{label}</h2>
      <div className="prefs-group__box">{children}</div>
      {note && <p className="prefs-group__note">{note}</p>}
    </section>
  );
}
export function Row({
  label,
  note,
  children,
}: {
  label: string;
  note?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="prefs-row">
      <span className="prefs-row__label">
        {label}
        {note && <small className="prefs-row__note">{note}</small>}
      </span>
      {children}
    </div>
  );
}
export function Switch({
  checked,
  label,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  label: string;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return <SystemSwitch checked={checked} disabled={disabled} label={label} onChange={onChange} />;
}
export function Segmented<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <Segment
      className="prefs-segment"
      label={name}
      onChange={onChange}
      options={options.map(([id, label]) => ({ value: id, label }))}
      value={value}
    />
  );
}
/** A row of colour swatches, each named for screen readers and on hover. */
export function Swatches({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="prefs-swatches">
      {options.map(([colour, label]) => (
        <label className="prefs-swatch" data-tip={label} key={colour} style={{ color: colour }}>
          <input
            aria-label={label}
            checked={value === colour}
            name={name}
            onChange={() => onChange(colour)}
            type="radio"
          />
        </label>
      ))}
    </div>
  );
}
export function Choices<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: readonly (readonly [T, string, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="prefs-choices">
      {options.map(([id, label, detail]) => (
        <label className="prefs-choice" key={id}>
          <input checked={value === id} name={name} onChange={() => onChange(id)} type="radio" />
          <span className="prefs-choice__text">
            <b>{label}</b>
            <span className="prefs-choice__detail">{detail}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
export function Select({
  value,
  options,
  onChange,
  label,
  disabled = false,
}: {
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
  /** Accessible label, since the row label is not a <label>. */
  label?: string;
  disabled?: boolean;
}) {
  return (
    <Dropdown
      className="prefs-dropdown"
      disabled={disabled}
      label={label ?? ''}
      onChange={onChange}
      options={options.map(([id, text]) => ({ value: id, label: text }))}
      value={value}
    />
  );
}
/** A line of text in a settings row, the design system's field. */
export function TextInput({
  label,
  value,
  onChange,
  className,
  ...rest
}: {
  label: string;
  value: string;
  /** Absent for a field that is only read (a link to copy). */
  onChange?: (value: string) => void;
  ref?: React.Ref<HTMLInputElement>;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <SystemTextField
      className={className === undefined ? 'prefs-field' : `prefs-field ${className}`}
      label={label}
      onChange={onChange ?? (() => {})}
      value={value}
      {...rest}
    />
  );
}
/** Marks a row as not built yet, in place of its control. */
export function Planned({ children = 'In development' }: { children?: React.ReactNode }) {
  return <span className="prefs-planned">{children}</span>;
}
export function Keys({ value }: { value: string }) {
  // Accepts free text such as `Alt+Cmd+1–4`, so it is drawn token by token: Mac symbols on a Mac,
  // key names elsewhere.
  const mac = isApple();
  const symbols: Record<string, string> = mac
    ? { Cmd: '⌘', Shift: '⇧', Ctrl: '⌃', Alt: '⌥', Enter: '↩', Backspace: '⌫' }
    : { Cmd: 'Ctrl', Enter: 'Enter' };
  return (
    <span className="prefs-keys">
      {value.split('+').map((key) => (
        <kbd key={key}>{symbols[key] ?? key}</kbd>
      ))}
    </span>
  );
}
